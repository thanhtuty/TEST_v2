import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import Product from '../../src/models/Product.js';
import User from '../../src/models/User.js';
import Session from '../../src/models/Session.js';
const run = promisify(execFile);
let repl, dir, uri;
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  uri = repl.getUri();
  await mongoose.connect(uri);
  dir = await mkdtemp(path.join(os.tmpdir(), 'modena-migration-'));
});
after(async () => { await mongoose.disconnect(); await repl?.stop(); if (dir) await rm(dir, { recursive: true, force: true }); });
const script = (args, maintenance = true) => run(process.execPath, ['scripts/migrate-inventory.js', ...args], { env: { ...process.env, MONGODB_URI: uri, MAINTENANCE_MODE: String(maintenance) } });

test('migration CLI reports, dry-runs, backs up, applies and restores exact legacy inventory', async () => {
  const p = await Product.create({ name: 'Legacy', price: 100, sizes: ['M', 'L'], colors: ['Black'], stock: 5, isActive: true });
  const plan = path.join(dir, 'plan.json'), backup = path.join(dir, 'inventory-backup.json');
  const report = JSON.parse((await script([])).stdout);
  assert.equal(report.products.length, 1);
  await writeFile(plan, JSON.stringify({ products: [{ id: String(p._id), version: 0, variants: [
    { size: 'M', color: 'Black', stock: 2 }, { size: 'L', color: 'Black', stock: 3 },
  ] }] }));
  assert.match((await script(['--plan', plan])).stdout, /Dry-run passed/);
  assert.equal((await Product.findById(p._id)).variants, undefined);
  await assert.rejects(script(['--plan', plan, '--apply', '--backup', backup], false), /MAINTENANCE_MODE/);
  await script(['--plan', plan, '--apply', '--backup', backup]);
  assert.equal((await Product.findById(p._id)).variants[0].stock, 2);
  assert.equal(JSON.parse(await readFile(backup, 'utf8')).format, 'modena-inventory-v1');
  await script(['--restore', backup, '--apply']);
  const restored = await Product.findById(p._id);
  assert.equal(restored.variants, undefined);
  assert.equal(restored.stock, 5);
  assert.deepEqual([...restored.sizes], ['M', 'L']);
});

test('migration refuses guessed totals, stale versions and restoring over later changes', async () => {
  const p = await Product.create({ name: 'Legacy 2', price: 100, stock: 4 });
  const plan = path.join(dir, 'plan2.json'), backup = path.join(dir, 'backup2.json');
  const allocation = { id: String(p._id), version: 0, variants: [{ size: 'M', color: 'Black', stock: 3 }] };
  await writeFile(plan, JSON.stringify({ products: [allocation] }));
  await assert.rejects(script(['--plan', plan]), /match legacy total/);
  allocation.variants[0].stock = 4;
  allocation.version = 99;
  await writeFile(plan, JSON.stringify({ products: [allocation] }));
  await assert.rejects(script(['--plan', plan]), /stale version/);
  allocation.version = 0;
  await writeFile(plan, JSON.stringify({ products: [allocation] }));
  await script(['--plan', plan, '--apply', '--backup', backup]);
  await Product.updateOne({ _id: p._id }, { $inc: { __v: 1, stock: -1, 'variants.0.stock': -1 } });
  await assert.rejects(script(['--restore', backup, '--apply']), /refusing to overwrite/);
  assert.equal((await Product.findById(p._id)).stock, 3);
});

test('full backup restores into empty database and invalidates sessions/reset links', async () => {
  const user = await User.create({ fullName: 'Backup Tester', email: 'backup@example.test', role: 'admin', passwordHash: 'fixture-hash', resetPasswordTokenHash: 'old-token', resetPasswordExpiresAt: new Date(Date.now() + 600000) });
  await Session.create({ userId: user._id, expiresAt: new Date(Date.now() + 600000) });
  const file = path.join(dir, 'database.json');
  await run(process.execPath, ['scripts/database-backup.js', 'backup', file], { env: { ...process.env, MONGODB_URI: uri } });
  const targetUri = new URL(uri);
  targetUri.pathname = '/restore_test';
  const env = { ...process.env, MONGODB_URI: targetUri.toString(), RESTORE_CONFIRM: 'restore_test' };
  await run(process.execPath, ['scripts/database-backup.js', 'restore', file], { env });
  const target = await mongoose.createConnection(targetUri.toString()).asPromise();
  try {
    const restored = await target.collection('users').findOne({ _id: user._id });
    assert.equal(restored.role, 'admin');
    assert.equal(restored.passwordHash, 'fixture-hash');
    assert.equal(restored.resetPasswordTokenHash, undefined);
    assert.equal(restored.authVersion, 1);
    assert.equal(await target.collection('auth_sessions').countDocuments(), 0);
    assert.equal(await target.collection('products').countDocuments(), await Product.countDocuments());
    await assert.rejects(run(process.execPath, ['scripts/database-backup.js', 'restore', file], { env }), /empty target/);
  } finally { await target.close(); }
});

test('backup does not create source indexes or enforce new constraints on legacy records', async () => {
  const sourceURI = new URL(uri);
  sourceURI.pathname = '/readonly_backup_source';
  const source = await mongoose.createConnection(sourceURI.toString(), { autoIndex: false, autoCreate: false }).asPromise();
  try {
    const names = ['users', 'products', 'carts', 'orders', 'auth_sessions'];
    for (const name of names) await source.db.createCollection(name);
    await source.collection('users').insertMany([{ email: 'legacy@example.test' }, { email: 'legacy@example.test' }]);
    const before = {};
    for (const name of names) before[name] = await source.collection(name).listIndexes().toArray();
    await run(process.execPath, ['scripts/database-backup.js', 'backup', path.join(dir, 'read-only-source.json')], {
      env: { ...process.env, MONGODB_URI: sourceURI.toString() },
    });
    for (const name of names) assert.deepEqual(await source.collection(name).listIndexes().toArray(), before[name]);
    assert.equal(await source.collection('users').countDocuments(), 2);
  } finally { await source.close(); }
});

test('new case-insensitive email index coexists with the legacy email_1 index', async () => {
  const indexURI = new URL(uri); indexURI.pathname = '/legacy_email_index';
  const connection = await mongoose.createConnection(indexURI.toString(), { autoIndex: false, autoCreate: false }).asPromise();
  try {
    await connection.db.createCollection('users');
    await connection.collection('users').createIndex({ email: 1 }, { name: 'email_1', unique: true });
    const model = connection.model('User', User.schema);
    await model.createIndexes();
    const indexes = await connection.collection('users').listIndexes().toArray();
    assert.ok(indexes.some(i => i.name === 'email_1'));
    assert.ok(indexes.some(i => i.name === 'email_unique_ci'));
    await connection.collection('users').insertOne({ email: 'legacy@example.test' });
    await assert.rejects(connection.collection('users').insertOne({ email: 'LEGACY@example.test' }), { code: 11000 });
  } finally { await connection.close(); }
});
