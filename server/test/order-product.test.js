import assert from "node:assert/strict";
import test from "node:test";
import Cart from "../src/models/Cart.js";
import Product from "../src/models/Product.js";
import Order from "../src/models/Order.js";
import { createOrder } from "../src/controllers/client/order.controller.js";
import { getProductClient } from "../src/controllers/client/product.controller.js";
import {
  getProduct, creatProduct, updateProduct, deleteProduct,
} from "../src/controllers/admin/product.controller.js";

const userId = "507f1f77bcf86cd799439011";
const productId = "507f1f77bcf86cd799439012";
const cartId = "507f1f77bcf86cd799439013";

async function invoke(controller, body = {}, params = { id: productId }) {
  const response = {
    code: 200,
    status(code) { this.code = code; return this; },
    json(data) { this.body = data; return this; },
  };
  await controller({ user: { _id: userId }, body, params }, response);
  return response;
}

function setupOrder(t, items = [{ productId, size: "M", color: "Đen", quantity: 2 }]) {
  const cart = new Cart({ _id: cartId, userId, items });
  const product = new Product({
    _id: productId, name: "Áo thử", price: 150000,
    sizes: ["M", "L"], colors: ["Đen"], stock: 5, isActive: true,
  });
  let orderCount = 0;
  let saveCount = 0;
  t.mock.method(Cart, "findOne", async (filter) => {
    assert.equal(String(filter._id), cartId);
    assert.equal(String(filter.userId), userId);
    return cart;
  });
  t.mock.method(Product, "findById", async () => product);
  t.mock.method(Order, "create", async (data) => {
    const order = new Order(data);
    await order.validate();
    orderCount++;
    return order;
  });
  t.mock.method(cart, "save", async () => { saveCount++; return cart; });
  return {
    cart, product,
    body: {
      id: cartId,
      customer: { name: "Người thử", phone: "0901234567", address: "Hà Nội" },
      totalAmount: 1, // Backend phải tự tính, không tin giá từ request.
    },
    get orderCount() { return orderCount; },
    get saveCount() { return saveCount; },
  };
}

test("đặt COD lấy giá database, lưu thông tin và làm rỗng giỏ, chưa trừ kho", async (t) => {
  const state = setupOrder(t);
  const response = await invoke(createOrder, state.body);
  assert.equal(response.code, 201);
  assert.equal(response.body.order.totalAmount, 300000);
  assert.equal(response.body.order.paymentMethod, "cod");
  assert.equal(response.body.order.status, "pending");
  assert.equal(response.body.order.items[0].name, "Áo thử");
  assert.equal(state.cart.items.length, 0);
  assert.equal(state.product.stock, 5);
  assert.equal(state.saveCount, 1);
  assert.equal((await invoke(createOrder, state.body)).code, 400);
  assert.equal(state.orderCount, 1);
});

test("giỏ không tồn tại/không thuộc người dùng trả 404", async (t) => {
  const state = setupOrder(t);
  t.mock.method(Cart, "findOne", async () => null);
  assert.equal((await invoke(createOrder, state.body)).code, 404);
  assert.equal(state.orderCount, 0);
});

test("không tạo đơn từ giỏ rỗng hoặc phương thức ngoài COD", async (t) => {
  const state = setupOrder(t);
  assert.equal((await invoke(createOrder, { ...state.body, paymentMethod: "bank" })).code, 400);
  state.cart.items = [];
  assert.equal((await invoke(createOrder, state.body)).code, 400);
  assert.equal(state.orderCount, 0);
});

test("chặn sản phẩm bị ẩn, sai biến thể, đã xóa trước khi lưu đơn", async (t) => {
  const state = setupOrder(t);
  state.product.isActive = false;
  assert.equal((await invoke(createOrder, state.body)).code, 409);
  state.product.isActive = true;
  state.product.sizes = ["L"];
  assert.equal((await invoke(createOrder, state.body)).code, 409);
  t.mock.method(Product, "findById", async () => null);
  assert.equal((await invoke(createOrder, state.body)).code, 409);
  assert.equal(state.orderCount, 0);
  assert.equal(state.saveCount, 0);
  assert.equal(state.cart.items.length, 1);
});

test("kiểm tra tồn kho cộng gộp qua nhiều size của cùng sản phẩm", async (t) => {
  const state = setupOrder(t, [
    { productId, size: "M", color: "Đen", quantity: 3 },
    { productId, size: "L", color: "Đen", quantity: 3 },
  ]);
  assert.equal((await invoke(createOrder, state.body)).code, 409);
  assert.equal(state.orderCount, 0);
  assert.equal(state.cart.items.length, 2);
});

test("không làm rỗng giỏ khi lưu đơn thất bại", async (t) => {
  const state = setupOrder(t);
  t.mock.method(Order, "create", async () => { throw new Error("write failed"); });
  assert.equal((await invoke(createOrder, state.body)).code, 500);
  assert.equal(state.cart.items.length, 1);
  assert.equal(state.saveCount, 0);
});

test("chi tiết, sửa, xóa sản phẩm không tồn tại trả 404", async (t) => {
  t.mock.method(Product, "findOne", async () => null);
  t.mock.method(Product, "findById", async () => null);
  t.mock.method(Product, "findByIdAndUpdate", async () => null);
  t.mock.method(Product, "findByIdAndDelete", async () => null);
  for (const controller of [getProductClient, getProduct, updateProduct, deleteProduct]) {
    assert.equal((await invoke(controller, { price: 170000 })).code, 404);
  }
});

test("tạo sản phẩm có mặc định đang bán và tồn kho bằng 0", async (t) => {
  t.mock.method(Product, "create", async (data) => new Product(data));
  const response = await invoke(creatProduct, { name: "Áo mới", price: 100000 });
  assert.equal(response.code, 201);
  assert.equal(response.body.product.isActive, true);
  assert.equal(response.body.product.stock, 0);
});

test("sửa nhận body trực tiếp, giữ giá trị false/0 và bỏ trường không được phép", async (t) => {
  t.mock.method(Product, "findByIdAndUpdate", async (id, update, options) => {
    assert.equal(id, productId);
    assert.equal(update.$set.price, 170000);
    assert.equal(update.$set.stock, 0);
    assert.equal(update.$set.isActive, false);
    assert.equal(update.$set._id, undefined);
    assert.equal(update.$set.$inc, undefined);
    assert.equal(update.$set.name, undefined);
    assert.equal(options.runValidators, true);
    return { _id: id, ...update.$set };
  });
  const response = await invoke(updateProduct, {
    price: 170000, stock: 0, isActive: false, _id: "other", $inc: { stock: 10 },
  });
  assert.equal(response.code, 200);
});
