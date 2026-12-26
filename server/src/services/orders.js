import mongoose from 'mongoose';
import crypto from 'node:crypto';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import { availableStock, BusinessError, hasVariantInventory } from './inventory.js';

export const transitions = { confirmed: ['pending'], shipping: ['confirmed'], completed: ['shipping'], cancelled: ['pending', 'confirmed'] };

function checkoutInput(body, key) {
  if (!body || !mongoose.isValidObjectId(body.id)) throw new BusinessError(400, 'Giỏ hàng không hợp lệ.');
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new BusinessError(400, 'Cần Idempotency-Key từ 16 đến 128 ký tự.');
  if (body.paymentMethod !== undefined && body.paymentMethod !== 'cod') throw new BusinessError(400, 'Chỉ hỗ trợ COD.');
  const customer = {};
  for (const [field, max] of [['name', 100], ['phone', 30], ['address', 500]]) {
    const value = body.customer?.[field];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
      throw new BusinessError(400, 'Thông tin nhận hàng không hợp lệ.');
    customer[field] = value.trim();
  }
  if (!/^[+\d][\d ()-]{8,29}$/.test(customer.phone)) throw new BusinessError(400, 'Số điện thoại không hợp lệ.');
  return { customer, fingerprint: crypto.createHash('sha256').update(JSON.stringify([String(body.id), customer, 'cod'])).digest('hex') };
}

export async function checkout(userId, body, key) {
  const { customer, fingerprint } = checkoutInput(body, key);
  const existing = async (session) => {
    const order = await Order.findOne({ userId, idempotencyKey: key }).session(session ?? null);
    if (order && order.requestFingerprint !== fingerprint) throw new BusinessError(409, 'Mã đặt hàng đã dùng cho nội dung khác.');
    return order;
  };
  let order = await existing();
  if (order) return { order, replay: true };
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      order = await existing(session);
      if (order) { result = { order, replay: true }; return; }
      const cart = await Cart.findOne({ _id: body.id, userId }).session(session);
      if (!cart) throw new BusinessError(404, 'Không tìm thấy giỏ hàng.');
      if (!cart.items.length) throw new BusinessError(409, 'Giỏ hàng đang trống.');
      const items = [];
      let totalAmount = 0;
      // Every mutation shares the transaction: a failed line rolls back all previous deductions.
      for (const item of cart.items) {
        if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) throw new BusinessError(409, 'Số lượng trong giỏ không hợp lệ.');
        const product = await Product.findById(item.productId).session(session);
        if (!product || product.isActive !== true || availableStock(product, item.size, item.color) < item.quantity)
          throw new BusinessError(409, 'Sản phẩm hoặc biến thể không còn đủ tồn kho.');
        if (!Number.isSafeInteger(product.price) || product.price < 0) throw new BusinessError(409, 'Giá sản phẩm không hợp lệ.');
        const variant = hasVariantInventory(product);
        const updated = await Product.updateOne({ _id: product._id, isActive: true,
          ...(variant ? { variants: { $elemMatch: { size: item.size, color: item.color, stock: { $gte: item.quantity } } } } : { 'variants.0': { $exists: false } }),
          stock: { $gte: item.quantity },
        }, { $inc: { ...(variant ? { 'variants.$.stock': -item.quantity } : {}), stock: -item.quantity, __v: 1 } }, { session });
        if (updated.modifiedCount !== 1) throw new BusinessError(409, 'Tồn kho vừa thay đổi, vui lòng thử lại.');
        items.push({ productId: product._id, name: product.name, price: product.price, size: item.size, color: item.color, quantity: item.quantity, inventoryMode: variant ? 'variant' : 'shared' });
        totalAmount += product.price * item.quantity;
      }
      if (!Number.isSafeInteger(totalAmount)) throw new BusinessError(409, 'Tổng tiền không hợp lệ.');
      [order] = await Order.create([{ userId, customer, items, totalAmount, paymentMethod: 'cod', status: 'pending',
        idempotencyKey: key, requestFingerprint: fingerprint, inventoryDeducted: true }], { session });
      cart.items = [];
      await cart.save({ session });
      result = { order, replay: false };
    });
    return result;
  } catch (error) {
    if (error.code === 11000) {
      const replay = await existing();
      if (replay) return { order: replay, replay: true };
    }
    throw error;
  } finally { await session.endSession(); }
}

export async function transitionOrder(id, status, userId) {
  if (!mongoose.isValidObjectId(id)) throw new BusinessError(400, 'Mã đơn không hợp lệ.');
  if (typeof status !== 'string') throw new BusinessError(400, 'Trạng thái không hợp lệ.');
  const previous = Object.hasOwn(transitions, status) ? transitions[status] : null;
  if (!previous || (userId && status !== 'cancelled')) throw new BusinessError(400, 'Trạng thái không hợp lệ.');
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      const filter = { _id: id, ...(userId ? { userId } : {}) };
      order = await Order.findOne(filter).session(session);
      if (!order) throw new BusinessError(404, 'Không tìm thấy đơn hàng.');
      if (order.status === status) return; // Repeated cancellation never restores twice.
      if (!(userId ? ['pending'] : previous).includes(order.status)) throw new BusinessError(409, 'Không thể chuyển trạng thái đơn hàng.');
      if (status !== 'cancelled' && !order.inventoryDeducted) throw new BusinessError(409, 'Đơn cũ chưa được đối soát và giữ kho. Cần xử lý trước khi xác nhận hoặc giao hàng.');
      if (status === 'cancelled' && order.inventoryDeducted) {
        for (const item of order.items) {
          const shared = item.inventoryMode === 'shared';
          const result = await Product.updateOne({ _id: item.productId, stock: { $lte: Number.MAX_SAFE_INTEGER - item.quantity },
            ...(shared ? { 'variants.0': { $exists: false } } : { variants: { $elemMatch: { size: item.size, color: item.color, stock: { $lte: Number.MAX_SAFE_INTEGER - item.quantity } } } }),
          }, { $inc: { ...(shared ? {} : { 'variants.$.stock': item.quantity }), stock: item.quantity, __v: 1 } }, { session });
          if (result.modifiedCount !== 1) throw new BusinessError(409, 'Không thể hoàn kho: cần khôi phục biến thể của sản phẩm.');
        }
        order.inventoryDeducted = false;
      }
      order.status = status;
      await order.save({ session });
    });
    return order;
  } finally { await session.endSession(); }
}

export function orderError(res, error) {
  const status = error.status ?? (['ValidationError', 'CastError'].includes(error.name) ? 400 :
    error.code === 20 || error.codeName === 'IllegalOperation' ? 503 : 500);
  return res.status(status).json({ message: error.status ? error.message : status === 503 ?
    'Đặt hàng cần MongoDB replica set. Vui lòng liên hệ cửa hàng.' : 'Không thể xử lý đơn hàng lúc này.' });
}
