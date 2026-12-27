import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import Cart from "../src/models/Cart.js";
import Product from "../src/models/Product.js";
import cartRoutes from "../src/routes/client/cart.routes.js";
import app from "../src/app.js";
import {
  createCart, getCart, addCartItem, updateCartItem, deleteCartItem, clearCart,
} from "../src/controllers/client/cart.controller.js";

const userId = "507f1f77bcf86cd799439011";
const otherUserId = "507f1f77bcf86cd799439012";
const productId = "507f1f77bcf86cd799439013";
const cartId = "507f1f77bcf86cd799439014";

// Mô phỏng database, dùng schema Mongoose thật, không đụng dữ liệu .env.
function setup(t, items = [], exists = true) {
  let stored = exists
    ? new Cart({ _id: cartId, userId, items, __v: 0 }).toObject()
    : null;
  const products = new Map([[productId, {
    _id: productId, name: "Áo thử", price: 100, sizes: ["M", "L"],
    variants: [{ size: "M", color: "\u0110en", stock: 3 }, { size: "L", color: "\u0110en", stock: 2 }],
    colors: ["Đen", "Trắng"], stock: 5, isActive: true, images: [],
  }]]);

  t.mock.method(Cart, "findOne", (filter) => {
    const matches = stored && String(filter.userId) === String(stored.userId) &&
      (filter._id === undefined || String(filter._id) === String(stored._id));
    const doc = matches ? new Cart(stored) : null;
    return {
      then(resolve, reject) { return Promise.resolve(doc).then(resolve, reject); },
      async populate() {
        if (!doc) return null;
        const data = doc.toObject();
        for (const item of data.items) {
          item.productId = products.get(String(item.productId)) ?? null;
        }
        return { toObject: () => data };
      },
    };
  });
  t.mock.method(Cart, "create", async (data) => {
    const doc = new Cart({ ...data, _id: cartId, __v: 0 });
    await doc.validate();
    stored = doc.toObject();
    return doc;
  });
  t.mock.method(Cart.prototype, "save", async function () {
    await this.validate();
    this.__v += 1;
    stored = this.toObject();
    return this;
  });
  t.mock.method(Product, "findById", async (id) => products.get(String(id)) ?? null);

  return {
    products,
    get stored() { return stored; },
    request(body = {}, params = { id: cartId }, owner = userId) {
      return { body, params, user: { _id: owner } };
    },
  };
}

async function invoke(controller, req) {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await controller(req, res);
  return res;
}

test("tạo giỏ mới và gọi lại trả cùng một giỏ", async (t) => {
  const state = setup(t, [], false);
  const first = await invoke(createCart, state.request());
  const second = await invoke(createCart, state.request());
  assert.equal(first.statusCode, 201);
  assert.equal(second.statusCode, 200);
  assert.equal(String(first.body.cart._id), String(second.body.cart._id));
});

test("xử lý trùng unique index khi tạo giỏ đồng thời", async (t) => {
  const state = setup(t, [], false);
  const create = Cart.create;
  t.mock.method(Cart, "create", async (data) => {
    await create(data); // Request khác đã tạo giỏ.
    throw Object.assign(new Error("duplicate"), { code: 11000 });
  });
  const result = await invoke(createCart, state.request());
  assert.equal(result.statusCode, 200);
  assert.equal(String(result.body.cart._id), cartId);
});

test("thêm, gộp và giới hạn tồn kho riêng của từng size", async (t) => {
  const state = setup(t);
  const body = { productId, size: "M", color: "Đen", quantity: 2 };
  assert.equal((await invoke(addCartItem, state.request(body))).statusCode, 200);
  assert.equal((await invoke(addCartItem, state.request({ ...body, quantity: "1" }))).statusCode, 200);
  assert.equal(state.stored.items.length, 1);
  assert.equal(state.stored.items[0].quantity, 3);
  assert.equal((await invoke(addCartItem, state.request({ ...body, size: "L" }))).statusCode, 200);
  assert.equal(state.stored.items.length, 2);
  assert.equal((await invoke(addCartItem, state.request({ ...body, quantity: 1 }))).statusCode, 409);
});

test("schema sẵn có chặn lượng âm trước khi cộng vào dòng cũ", async (t) => {
  const state = setup(t, [{ productId, size: "M", color: "Đen", quantity: 3 }]);
  const result = await invoke(addCartItem, state.request({ productId, size: "M", color: "Đen", quantity: -1 }));
  assert.equal(result.statusCode, 400);
  assert.equal(state.stored.items[0].quantity, 3);
});

test("chặn sản phẩm đã ẩn, đã xóa và size/màu không được bán", async (t) => {
  const state = setup(t);
  const body = { productId, size: "XL", color: "Đen", quantity: 1 };
  assert.equal((await invoke(addCartItem, state.request(body))).statusCode, 400);
  state.products.get(productId).isActive = false;
  assert.equal((await invoke(addCartItem, state.request({ ...body, size: "M" }))).statusCode, 404);
  state.products.delete(productId);
  assert.equal((await invoke(addCartItem, state.request({ ...body, size: "M" }))).statusCode, 404);
  assert.equal(state.stored.items.length, 0);
});

test("cập nhật là thay số lượng và tính cả những dòng khác", async (t) => {
  const state = setup(t, [
    { productId, size: "M", color: "Đen", quantity: 1 },
    { productId, size: "L", color: "Đen", quantity: 2 },
  ]);
  const params = { id: cartId, itemId: String(state.stored.items[0]._id) };
  assert.equal((await invoke(updateCartItem, state.request({ quantity: 3 }, params))).statusCode, 200);
  assert.equal(state.stored.items[0].quantity, 3);
  assert.equal((await invoke(updateCartItem, state.request({ quantity: 4 }, params))).statusCode, 409);
  assert.equal(state.stored.items[0].quantity, 3);
});

test("tất cả API đọc/sửa chỉ truy cập giỏ của chủ sở hữu", async (t) => {
  const state = setup(t, [{ productId, size: "M", color: "Đen", quantity: 1 }]);
  const params = { id: cartId, itemId: String(state.stored.items[0]._id) };
  for (const controller of [getCart, addCartItem, updateCartItem, deleteCartItem, clearCart]) {
    const result = await invoke(controller, state.request({}, params, otherUserId));
    assert.equal(result.statusCode, 404);
  }
  assert.equal(state.stored.items.length, 1);
});

test("xem giỏ tính tiền, đánh dấu thiếu kho và sản phẩm đã xóa", async (t) => {
  const state = setup(t, [{ productId, size: "M", color: "Đen", quantity: 2 }]);
  let result = await invoke(getCart, state.request({}, {}));
  assert.equal(result.body.summary.estimatedTotal, 200);
  assert.equal(result.body.summary.totalQuantity, 2);
  assert.equal(result.body.cart.items[0].lineTotal, 200);
  assert.equal(result.body.summary.hasUnavailableItems, false);
  state.products.get(productId).variants[0].stock = 1;
  result = await invoke(getCart, state.request({}, {}));
  assert.equal(result.body.cart.items[0].available, false);
  state.products.delete(productId);
  result = await invoke(getCart, state.request({}, {}));
  assert.equal(result.body.summary.estimatedTotal, null);
  assert.equal(result.body.summary.hasUnavailableItems, true);
  assert.equal(result.body.cart.items.length, 1);
});

test("xóa món đã mất sản phẩm và làm rỗng giỏ vẫn giữ document", async (t) => {
  const state = setup(t, [
    { productId, size: "M", color: "Đen", quantity: 1 },
    { productId, size: "L", color: "Đen", quantity: 1 },
  ]);
  state.products.delete(productId);
  const params = { id: cartId, itemId: String(state.stored.items[0]._id) };
  assert.equal((await invoke(deleteCartItem, state.request({}, params))).statusCode, 200);
  assert.equal(state.stored.items.length, 1);
  assert.equal((await invoke(clearCart, state.request())).statusCode, 200);
  assert.equal(state.stored.items.length, 0);
  assert.equal(String(state.stored._id), cartId);
});

test("lỗi phiên bản khi lưu được trả thành 409", async (t) => {
  const state = setup(t);
  t.mock.method(Cart.prototype, "save", async () => {
    throw Object.assign(new Error("stale"), { name: "VersionError" });
  });
  const result = await invoke(addCartItem, state.request({ productId, size: "M", color: "Đen", quantity: 1 }));
  assert.equal(result.statusCode, 409);
});

test("route GET giỏ hiện tại và DELETE toàn bộ items đã được nối", async (t) => {
  const state = setup(t);
  const serverApp = express();
  serverApp.use((req, res, next) => { req.user = { _id: userId }; next(); });
  serverApp.use("/api/cart", cartRoutes);
  const server = serverApp.listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); return new Promise((resolve) => server.close(resolve)); });
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/api/cart`)).status, 200);
  assert.equal((await fetch(`${base}/api/cart/${cartId}/items`, { method: "DELETE" })).status, 200);
  assert.equal(state.stored.items.length, 0);
});

test("router thật từ chối truy cập cart khi không có JWT", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); return new Promise((resolve) => server.close(resolve)); });
  await new Promise((resolve) => server.once("listening", resolve));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/cart`);
  assert.equal(response.status, 401);
});
