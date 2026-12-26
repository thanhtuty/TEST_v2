import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Session from '../src/models/Session.js';
import { inventoryFields } from '../src/services/inventory.js';
import { smoke } from './smoke.js';

// The source is read only by database-backup.js. Every restore and HTTP mutation
// below targets a newly created loopback replica set, never the source cluster.
const run = promisify(execFile);
let repl, server;
try {
  if (!process.argv.includes('--source-from-env') || !process.env.MONGODB_URI)
    throw new Error('Explicit --source-from-env and MONGODB_URI are required');
  await fs.access(path.resolve('../client/dist/index.html'));
  const directory = path.resolve('backups', `rehearsal-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const backup = path.join(directory, 'database.json');
  await run(process.execPath, ['scripts/database-backup.js', 'backup', backup], { env: { ...process.env } });
  const snapshot = mongoose.mongo.BSON.EJSON.parse(await fs.readFile(backup, 'utf8'));
  const sourceCounts = Object.fromEntries(Object.entries(snapshot.collections).map(([name, docs]) => [name, docs.length]));

  repl = await MongoMemoryReplSet.create({ binary: { systemBinary: process.env.MONGOMS_SYSTEM_BINARY }, replSet: { count: 1 } });
  const target = new URL(repl.getUri());
  target.pathname = '/release_rehearsal';
  assert.equal(target.hostname, '127.0.0.1', 'Restore target must be a newly created local replica set');
  const localURI = target.toString();
  assert.notEqual(localURI, process.env.MONGODB_URI);
  await run(process.execPath, ['scripts/database-backup.js', 'restore', backup], {
    env: { ...process.env, MONGODB_URI: localURI, RESTORE_CONFIRM: 'release_rehearsal' },
  });
  // All subsequent model calls are connected exclusively to the disposable copy.
  process.env.MONGODB_URI = localURI;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.APP_ENV = 'staging';
  process.env.NODE_ENV = 'production';
  process.env.LOG_REQUESTS = 'false';
  process.env.STATIC_DIR = path.resolve('../client/dist');
  for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM']) delete process.env[key];
  await mongoose.connect(localURI);
  await Promise.all([User, Product, Cart, Order, Session].map(model => model.init()));
  const restoredCounts = {};
  for (const model of [User, Product, Cart, Order, Session]) {
    const name = model.collection.name;
    restoredCounts[name] = await model.countDocuments();
    assert.equal(restoredCounts[name], name === 'auth_sessions' ? 0 : sourceCounts[name]);
  }
  const allocations = (await Product.find().lean()).filter(p => !p.variants?.length).map(p => ({
    id: String(p._id), name: p.name, version: p.__v ?? 0, legacyStock: p.stock,
    sizes: p.sizes, colors: p.colors, variants: [],
  }));
  await fs.writeFile(path.join(directory, 'allocation-plan.json'), JSON.stringify({
    note: 'Human inventory reconciliation required. Do not guess variant quantities.', products: allocations,
  }, null, 2), { flag: 'wx', mode: 0o600 });
  const legacyOpenOrders = await Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'shipping'] }, inventoryDeducted: { $ne: true } });
  const { default: app } = await import('../src/app.js');
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const smokeResult = await smoke(origin, { requireHttps: false });
  async function api(route, { token, body, method = 'GET', key } = {}) {
    const response = await fetch(origin + '/api' + route, { method, headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, body: await response.json() };
  }
  const password = crypto.randomBytes(24).toString('base64url');
  const user = await User.create({ fullName: 'Release Rehearsal', email: `rehearsal-${crypto.randomUUID()}@example.test`,
    passwordHash: await argon2.hash(password), role: 'customer' });
  const login = await api('/auth/login', { method: 'POST', body: { email: user.email, password } });
  assert.equal(login.status, 200);
  const token = login.body.token;
  const p = await Product.create({ name: 'Synthetic rehearsal item', price: 100000, isActive: true,
    ...inventoryFields([{ size: 'M', color: 'Test', stock: 2 }]) });
  const cart = (await api('/cart', { method: 'POST', token, body: {} })).body.cart;
  assert.equal((await api(`/cart/${cart._id}/items`, { method: 'POST', token, body: { productId: String(p._id), size: 'M', color: 'Test', quantity: 1 } })).status, 200);
  const body = { id: cart._id, customer: { name: 'Rehearsal', phone: '0901234567', address: 'Synthetic local test address' }, paymentMethod: 'cod' };
  const key = crypto.randomUUID();
  const placed = await api('/order', { method: 'POST', token, body, key });
  assert.equal(placed.status, 201);
  assert.equal((await Product.findById(p._id)).stock, 1);
  const replay = await api('/order', { method: 'POST', token, body, key });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.order._id, placed.body.order._id);
  assert.equal((await api(`/order/${placed.body.order._id}/cancel`, { method: 'PATCH', token, body: {} })).status, 200);
  assert.equal((await Product.findById(p._id)).stock, 2);
  assert.equal((await api('/auth/logout', { method: 'POST', token, body: {} })).status, 200);
  assert.equal((await api('/cart', { token })).status, 401);
  const report = { completedAt: new Date().toISOString(), sourceRecordsWritten: false, localCopyDestroyedOnExit: true,
    sourceCounts, restoredCounts, smokeChecks: smokeResult.checks, syntheticCheckoutReplayCancelLogout: 'passed',
    productsAwaitingAllocation: allocations.length, legacyOpenOrdersAwaitingReconciliation: legacyOpenOrders,
    dataReconciliationRequired: allocations.length > 0 || legacyOpenOrders > 0,
    productionDeploymentAttempted: false,
  };
  await fs.writeFile(path.join(directory, 'report.json'), JSON.stringify(report, null, 2), { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify({ ...report, outputDirectory: directory }));
} catch (error) {
  // Keep URI, credentials, customer records and child-process environments out of logs.
  console.error(JSON.stringify({ rehearsal: 'failed', errorType: error.name, message: error instanceof assert.AssertionError ? error.message : 'Rehearsal stopped; source data was not modified.' }));
  process.exitCode = 1;
} finally {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  await mongoose.disconnect();
  await repl?.stop();
}
