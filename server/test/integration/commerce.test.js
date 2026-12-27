import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Session from '../../src/models/Session.js';
import Product from '../../src/models/Product.js';
import Cart from '../../src/models/Cart.js';
import Order from '../../src/models/Order.js';
import { inventoryFields } from '../../src/services/inventory.js';
import mailer from '../../src/config/mailer.js';

let repl, server, base, passwordHash;
const customer = { name: 'Test Customer', phone: '0901234567', address: '10 Test Street' };
const key = () => crypto.randomUUID();
before(async () => {
  process.env.JWT_SECRET = 'test-only-secret-with-at-least-32-characters';
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([User.init(), Session.init(), Product.init(), Cart.init(), Order.init()]);
  passwordHash = await argon2.hash('Password123!');
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  await mongoose.disconnect();
  await repl?.stop();
});
beforeEach(async () => {
  await Promise.all([User, Session, Product, Cart, Order].map(model => model.deleteMany({})));
});
async function request(path, { token, method = 'GET', body, idempotencyKey } = {}) {
  const response = await fetch(base + path, { method, headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
  }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
}
async function account(role = 'customer') {
  const user = await User.create({ fullName: 'Tester', email: `${key()}@example.com`, passwordHash, role });
  const login = await request(role === 'admin' ? '/admin/auth/login' : '/auth/login', { method: 'POST', body: { email: user.email.toUpperCase(), password: 'Password123!' } });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  return { user, token: login.body.token };
}
async function product(stock = 3) {
  return Product.create({ name: 'Shirt', price: 150000, isActive: true,
    ...inventoryFields([{ size: 'M', color: 'Black', stock }, { size: 'L', color: 'Black', stock: 10 }]) });
}
async function cartFor(user, p, quantity = 1) {
  return Cart.create({ userId: user._id, items: [{ productId: p._id, size: 'M', color: 'Black', quantity }] });
}
const place = (a, cart, idempotencyKey = key(), extra = {}) => request('/order', {
  token: a.token, method: 'POST', idempotencyKey, body: { id: String(cart._id), customer, ...extra },
});

test('real HTTP checkout uses database price, deducts the selected variant and clears cart', async () => {
  const a = await account(), p = await product(), cart = await cartFor(a.user, p, 2);
  const result = await place(a, cart, key(), { totalAmount: 1 });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.equal(result.body.order.totalAmount, 300000);
  const stored = await Product.findById(p._id);
  assert.deepEqual(stored.variants.map(v => v.stock), [1, 10]);
  assert.equal(stored.stock, 11);
  assert.equal((await Cart.findById(cart._id)).items.length, 0);
});

test('concurrent shoppers cannot oversell the last unit', async () => {
  const p = await product(1);
  const shoppers = await Promise.all(Array.from({ length: 8 }, () => account()));
  const carts = await Promise.all(shoppers.map(a => cartFor(a.user, p)));
  const results = await Promise.all(shoppers.map((a, i) => place(a, carts[i])));
  assert.equal(results.filter(r => r.status === 201).length, 1, JSON.stringify(results));
  assert.equal(results.filter(r => r.status === 409).length, 7);
  assert.equal(await Order.countDocuments(), 1);
  assert.equal((await Product.findById(p._id)).variants[0].stock, 0);
  assert.equal(await Cart.countDocuments({ 'items.0': { $exists: true } }), 7);
});

test('concurrent duplicate keys and repeated HTTP requests return one order', async () => {
  const a = await account(), p = await product(), cart = await cartFor(a.user, p), k = key();
  const results = await Promise.all(Array.from({ length: 5 }, () => place(a, cart, k)));
  assert.ok(results.every(r => [200, 201].includes(r.status)), JSON.stringify(results));
  assert.equal(new Set(results.map(r => r.body.order._id)).size, 1);
  assert.equal(await Order.countDocuments(), 1);
  assert.equal((await Product.findById(p._id)).variants[0].stock, 2);
  assert.equal((await place(a, cart, k, { customer: { ...customer, name: 'Different' } })).status, 409);
});

test('different keys racing on one cart still produce only one order', async () => {
  const a = await account(), p = await product(), cart = await cartFor(a.user, p);
  const results = await Promise.all([place(a, cart), place(a, cart)]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal(await Order.countDocuments(), 1);
  assert.equal((await Product.findById(p._id)).variants[0].stock, 2);
});

test('insufficient second line rolls back the first deduction and keeps cart', async () => {
  const a = await account(), p = await product(), p2 = await product(0), cart = await cartFor(a.user, p);
  cart.items.push({ productId: p2._id, size: 'M', color: 'Black', quantity: 1 });
  await cart.save();
  assert.equal((await place(a, cart)).status, 409);
  assert.equal((await Product.findById(p._id)).variants[0].stock, 3);
  assert.equal(await Order.countDocuments(), 0);
  assert.equal((await Cart.findById(cart._id)).items.length, 2);
});

test('failure after creating order rolls back order, stock and cart', async t => {
  const a = await account(), p = await product(), cart = await cartFor(a.user, p);
  t.mock.method(Cart.prototype, 'save', async () => { throw new Error('simulated disk error'); });
  assert.equal((await place(a, cart)).status, 500);
  assert.equal(await Order.countDocuments(), 0);
  assert.equal((await Product.findById(p._id)).stock, 13);
  assert.equal((await Cart.findById(cart._id)).items.length, 1);
});

test('concurrent customer and admin cancellation restores exactly once, including hidden products', async () => {
  const a = await account(), admin = await account('admin'), p = await product(), cart = await cartFor(a.user, p, 2);
  const order = (await place(a, cart)).body.order;
  assert.equal((await request(`/admin/product/${p._id}`, { token: admin.token, method: 'DELETE' })).status, 200);
  const results = await Promise.all([
    request(`/order/${order._id}/cancel`, { token: a.token, method: 'PATCH', body: {} }),
    request(`/admin/order/${order._id}`, { token: admin.token, method: 'PATCH', body: { status: 'cancelled' } }),
  ]);
  assert.ok(results.every(r => r.status === 200), JSON.stringify(results));
  assert.equal((await Product.findById(p._id)).stock, 13);
  assert.equal((await Order.findById(order._id)).inventoryDeducted, false);
});

test('order ownership and allowed status transitions enforced', async () => {
  const a = await account(), b = await account(), admin = await account('admin'), p = await product(), cart = await cartFor(a.user, p);
  assert.equal((await place(b, cart)).status, 404);
  const order = (await place(a, cart)).body.order;
  assert.equal((await request(`/order/${order._id}`, { token: b.token })).status, 404);
  assert.equal((await request(`/order/${order._id}/cancel`, { token: b.token, method: 'PATCH', body: {} })).status, 404);
  const change = status => request(`/admin/order/${order._id}`, { token: admin.token, method: 'PATCH', body: { status } });
  assert.equal((await change('shipping')).status, 409);
  assert.equal((await change('confirmed')).status, 200);
  assert.equal((await request(`/order/${order._id}/cancel`, { token: a.token, method: 'PATCH', body: {} })).status, 409);
  assert.equal((await change('shipping')).status, 200);
  assert.equal((await change('cancelled')).status, 409);
  assert.equal((await change('completed')).status, 200);
  assert.equal((await change('__proto__')).status, 400);
});

test('admin updates reject stale inventory versions and removal of old variants', async () => {
  const a = await account(), admin = await account('admin'), p = await product(), cart = await cartFor(a.user, p);
  await place(a, cart);
  const update = body => request(`/admin/product/${p._id}`, { token: admin.token, method: 'PATCH', body });
  assert.equal((await update({ version: 0, variants: [{ size: 'M', color: 'Black', stock: 99 }] })).status, 409);
  assert.equal((await update({ version: 1, variants: [{ size: 'M', color: 'Black', stock: 99 }] })).status, 409);
  assert.equal((await update({ version: 1, variants: [{ size: 'M', color: 'Black', stock: 2 }, { size: 'L', color: 'Black', stock: 10 }] })).status, 200);
});

test('legacy products retain shared stock and cancellation restores it without inventing variants', async () => {
  const a = await account();
  const p = await Product.create({ name: 'Legacy', price: 1, stock: 100, sizes: ['M'], colors: ['Black'], isActive: true });
  const cart = await cartFor(a.user, p);
  const placed = await place(a, cart);
  assert.equal(placed.status, 201);
  assert.equal(placed.body.order.items[0].inventoryMode, 'shared');
  assert.equal((await Product.findById(p._id)).stock, 99);
  assert.equal((await Product.findById(p._id)).variants, undefined);
  assert.equal((await request(`/order/${placed.body.order._id}/cancel`, { token: a.token, method: 'PATCH', body: {} })).status, 200);
  assert.equal((await Product.findById(p._id)).stock, 100);
});

test('legacy shared inventory cannot oversell across different sizes, and migration is blocked while reserved', async () => {
  const a = await account(), b = await account(), admin = await account('admin');
  const p = await Product.create({ name: 'Shared shirt', price: 100, stock: 1, sizes: ['M', 'L'], colors: ['Black'], isActive: true });
  const first = await cartFor(a.user, p), second = await cartFor(b.user, p);
  second.items[0].size = 'L'; await second.save();
  const results = await Promise.all([place(a, first), place(b, second)]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal((await Product.findById(p._id)).stock, 0);
  const update = await request(`/admin/product/${p._id}`, { token: admin.token, method: 'PATCH', body: { version: 1, confirmAllocation: true, variants: [{ size: 'M', color: 'Black', stock: 0 }] } });
  assert.equal(update.status, 409);
  assert.equal((await Product.findById(p._id)).variants, undefined);
});

test('legacy cart adds up all sizes against the same stock pool', async () => {
  const a = await account();
  const p = await Product.create({ name: 'Shared cart shirt', price: 100, stock: 3, sizes: ['M', 'L'], colors: ['Black'], isActive: true });
  const cart = await cartFor(a.user, p, 2);
  const add = quantity => request(`/cart/${cart._id}/items`, { token: a.token, method: 'POST', body: { productId: String(p._id), size: 'L', color: 'Black', quantity } });
  assert.equal((await add(2)).status, 409);
  assert.equal((await add(1)).status, 200);
  const summary = await request('/cart', { token: a.token });
  assert.equal(summary.body.summary.totalQuantity, 3);
  assert.equal(summary.body.summary.hasUnavailableItems, false);
  await Product.updateOne({ _id: p._id }, { $set: { stock: 2 } });
  assert.equal((await request('/cart', { token: a.token })).body.summary.hasUnavailableItems, true);
});

test('registration unique email ignores case and cannot escalate role', async () => {
  const body = { email: 'Same@Example.com', fullName: 'Test', password: 'Password123!', role: 'admin' };
  const results = await Promise.all([
    request('/auth/register', { method: 'POST', body }),
    request('/auth/register', { method: 'POST', body: { ...body, email: 'same@example.com' } }),
  ]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal((await User.findOne()).role, 'customer');
});

test('customer cannot access admin; admin logout invalidates its token', async () => {
  const a = await account(), admin = await account('admin');
  assert.equal((await request('/admin/product', { token: a.token })).status, 403);
  assert.equal((await request('/admin/product', { token: admin.token })).status, 200);
  assert.equal((await request('/admin/auth/logout', { token: admin.token, method: 'POST', body: {} })).status, 200);
  assert.equal((await request('/admin/product', { token: admin.token })).status, 401);
});

test('password change revokes every session including sessions issued against older authVersion', async () => {
  const a = await account();
  assert.equal((await request('/auth/password', { token: a.token, method: 'PATCH', body: { currentPassword: 'Password123!', newPassword: 'short' } })).status, 400);
  assert.equal((await request('/auth/password', { token: a.token, method: 'PATCH', body: { currentPassword: 'Password123!', newPassword: 'ChangedPassword123!' } })).status, 200);
  assert.equal((await request('/user/profile', { token: a.token })).status, 401);
  const stale = await Session.create({ userId: a.user._id, expiresAt: new Date(Date.now() + 3600000), authVersion: 0 });
  const token = jwt.sign({ userId: String(a.user._id), sessionId: String(stale._id) }, process.env.JWT_SECRET);
  assert.equal((await request('/cart', { token })).status, 401);
});

test('invalid checkout, profile operators, broken JSON and forged JWT rejected', async () => {
  const a = await account();
  assert.equal((await request('/order', { token: a.token, method: 'POST', body: {} })).status, 400);
  assert.equal((await request('/user/profile', { token: a.token, method: 'PATCH', body: { fullName: { $gt: '' } } })).status, 400);
  const bad = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(bad.status, 400);
  assert.equal((await request('/admin/order', { token: 'forged' })).status, 401);
});

test('password reset uses an expiring single-use token and revokes all sessions', async t => {
  t.mock.method(mailer, 'isConfigured', () => true);
  const a = await account();
  let sent;
  process.env.CLIENT_URL = 'https://store.example.test';
  t.mock.method(mailer, 'sendMail', async mail => { sent = mail; });
  const response = await request('/auth/forgot-password', { method: 'POST', body: { email: a.user.email } });
  assert.equal(response.status, 200);
  const resetLink = sent.text.match(/https:\/\/[^\s]+/)[0];
  const token = new URL(resetLink).searchParams.get('token');
  const reset = () => request('/auth/reset-password', { method: 'POST', body: { token, newPassword: 'ResetPassword123!' } });
  const results = await Promise.all([reset(), reset()]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  assert.equal(await Session.countDocuments({ userId: a.user._id }), 0);
  assert.equal((await request('/cart', { token: a.token })).status, 401);
  const login = await request('/auth/login', { method: 'POST', body: { email: a.user.email, password: 'ResetPassword123!' } });
  assert.equal(login.status, 200);
});

test('legacy product options can be repaired with version checks while variant stock stays protected', async () => {
  const admin = await account('admin');
  const p = await Product.create({ name: 'Legacy missing options', price: 100, stock: 5, isActive: true });
  const body = { version: 0, sizes: [' M ', 'L', 'M'], colors: ['Black'], stock: 5 };
  const result = await request(`/admin/product/${p._id}`, { method: 'PATCH', token: admin.token, body });
  assert.equal(result.status, 200); assert.deepEqual(result.body.product.sizes, ['M', 'L']);
  assert.equal((await request(`/admin/product/${p._id}`, { method: 'PATCH', token: admin.token, body })).status, 409);
  const variant = await product();
  assert.equal((await request(`/admin/product/${variant._id}`, { method: 'PATCH', token: admin.token, body: { version: 0, stock: 999 } })).status, 400);
});
test('unconfigured reset email gives the same service-unavailable response for every address', async t => {
  t.mock.method(mailer, 'isConfigured', () => false);
  const a = await account();
  const one = await request('/auth/forgot-password', { method: 'POST', body: { email: a.user.email } });
  const two = await request('/auth/forgot-password', { method: 'POST', body: { email: 'missing@example.test' } });
  assert.equal(one.status, 503); assert.deepEqual(one, two);
  assert.equal((await User.findById(a.user._id).select('+resetPasswordTokenHash')).resetPasswordTokenHash, undefined);
});
