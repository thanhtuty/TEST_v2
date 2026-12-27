import Product from '../../models/Product.js';
import Order from '../../models/Order.js';
import { BusinessError, inventoryFields, variantKey } from '../../services/inventory.js';

const fail = (res, error) => res.status(error.status ?? (['ValidationError', 'CastError'].includes(error.name) ? 400 : error.name === 'VersionError' ? 409 : 500))
  .json({ message: error.status ? error.message : 'Không thể xử lý sản phẩm. Kiểm tra dữ liệu hoặc tải lại.' });

function fields(body) {
  const data = {};
  for (const field of ['name', 'description', 'price', 'category', 'images', 'isActive'])
    if (body[field] !== undefined) data[field] = body[field];
  if (data.price !== undefined && (!Number.isSafeInteger(data.price) || data.price < 0)) throw new BusinessError(400, 'Giá phải là số nguyên không âm.');
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') throw new BusinessError(400, 'Trạng thái bán không hợp lệ.');
  if (data.images !== undefined && (!Array.isArray(data.images) || data.images.length > 20 || data.images.some(v => typeof v !== 'string' || v.length > 2000 || !/^(https?:\/\/|\/(?!\/))/.test(v))))
    throw new BusinessError(400, 'Ảnh phải là đường dẫn HTTP, HTTPS hoặc đường dẫn bắt đầu bằng /.');
  return data;
}

export const getProducts = async (req, res) => {
  try { return res.json({ product: await Product.find() }); } catch (error) { return fail(res, error); }
};
export const getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) throw new BusinessError(404, 'Không tìm thấy sản phẩm.');
    return res.json({ product });
  } catch (error) { return fail(res, error); }
};
export const creatProduct = async (req, res) => {
  try {
    const product = await Product.create({ ...fields(req.body), ...inventoryFields(req.body.variants), isActive: req.body.isActive ?? true, updatedAt: new Date() });
    return res.status(201).json({ product });
  } catch (error) { return fail(res, error); }
};
export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) throw new BusinessError(404, 'Không tìm thấy sản phẩm.');
    if (req.body.version !== (product.__v ?? 0)) throw new BusinessError(409, 'Sản phẩm vừa thay đổi. Vui lòng tải lại trước khi lưu.');
    const data = fields(req.body);
    if (req.body.variants !== undefined) {
      if (!product.variants?.length) {
        const sharedOrders = await Order.exists({ inventoryDeducted: true, status: { $in: ['pending', 'confirmed', 'shipping'] }, items: { $elemMatch: { productId: product._id, inventoryMode: 'shared' } } });
        if (sharedOrders) throw new BusinessError(409, 'Cần xử lý các đơn đã trừ kho chung trước khi chuyển sang kho biến thể.');
        if (!req.body.confirmAllocation) throw new BusinessError(400, 'Cần xác nhận phân bổ tồn kho trước khi chuyển sản phẩm cũ sang biến thể.');
      }
      const inventory = inventoryFields(req.body.variants);
      const newKeys = new Set(inventory.variants.map(v => variantKey(v.size, v.color)));
      for (const v of product.variants ?? []) {
        if (!newKeys.has(variantKey(v.size, v.color))) throw new BusinessError(409, 'Giữ biến thể cũ và đặt tồn kho bằng 0 thay vì xóa.');
      }
      Object.assign(data, inventory);
    } else if (['stock', 'sizes', 'colors'].some(key => req.body[key] !== undefined)) {
      if (product.variants?.length) throw new BusinessError(400, 'Cập nhật tồn kho bằng danh sách variants.');
      if (req.body.stock !== undefined) {
        if (!Number.isSafeInteger(req.body.stock) || req.body.stock < 0) throw new BusinessError(400, 'Tồn kho chung phải là số nguyên không âm.');
        data.stock = req.body.stock;
      }
      for (const [key, max] of [['sizes', 50], ['colors', 100]]) if (req.body[key] !== undefined) {
        const values = req.body[key];
        if (!Array.isArray(values) || values.length > 100 || values.some(v => typeof v !== 'string' || !v.trim() || v.trim().length > max))
          throw new BusinessError(400, 'Danh sách màu/kích cỡ không hợp lệ.');
        data[key] = [...new Set(values.map(v => v.trim()))];
      }
    }
    Object.assign(product, data, { updatedAt: new Date() });
    await product.save();
    return res.json({ product });
  } catch (error) { return fail(res, error); }
};
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { $set: { isActive: false, updatedAt: new Date() }, $inc: { __v: 1 } }, { returnDocument: 'after' });
    if (!product) throw new BusinessError(404, 'Không tìm thấy sản phẩm.');
    return res.json({ message: 'Đã ẩn sản phẩm; giữ dữ liệu để xử lý đơn hàng.', product });
  } catch (error) { return fail(res, error); }
};
