import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import Product from '../../src/models/Product.js';
import app from '../../src/app.js';

let repl, server, base;
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri()); await Product.init();
  server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/product`;
});
after(async () => { if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } await mongoose.disconnect(); await repl?.stop(); });
beforeEach(async () => { await Product.deleteMany({}); });
async function seed(count = 30) {
  return Product.insertMany(Array.from({ length: count }, (_, i) => ({ name: `Shirt ${String(i).padStart(3, '0')}`, price: 100 + i,
    category: i % 2 ? 'Shirts' : 'Trousers', stock: i % 3 ? 5 : 0, sizes: ['M'], colors: ['Black'], isActive: true, updatedAt: new Date(1700000000000 + i) })));
}
async function get(query) { const response = await fetch(base + query); return { status: response.status, body: await response.json() }; }

test('catalog paginates with stable ordering, facets and bounded page sizes', async () => {
  await seed();
  await Product.create({ name: 'Hidden', price: 1, category: 'Hidden', stock: 5, isActive: false });
  const first = await get('?page=1&limit=12&sort=price-asc');
  assert.equal(first.status, 200); assert.equal(first.body.product.length, 12);
  assert.deepEqual(first.body.pagination, { page: 1, limit: 12, total: 30, pages: 3 });
  assert.equal(first.body.product[0].price, 100); assert.equal(first.body.catalogTotal, 30);
  assert.deepEqual(first.body.categories.map(c => c.count), [15, 15]);
  const last = await get('?page=999&limit=12&sort=price-asc');
  assert.equal(last.body.pagination.page, 3); assert.equal(last.body.product.length, 6);
  assert.equal((await get('?limit=999')).body.pagination.limit, 48);
});
test('catalog combines search/category/stock and treats regex metacharacters literally', async () => {
  await seed();
  const result = await get('?page=1&category=Shirts&stock=true&q=shirt&sort=price-desc');
  assert.equal(result.body.pagination.total, 10);
  assert.ok(result.body.product.every(p => p.category === 'Shirts' && p.stock > 0));
  await Product.create({ name: 'Special (test)', price: 1, isActive: true });
  assert.equal((await get('?q=%28test%29')).body.pagination.total, 1);
  assert.equal((await get('?q=not-found')).body.product.length, 0);
});
test('catalog favorite IDs are bounded and malformed filters rejected', async () => {
  const products = await seed(3);
  const one = await get(`?ids=${products[1]._id}&page=1`);
  assert.equal(one.body.product.length, 1); assert.equal(one.body.product[0]._id, String(products[1]._id));
  assert.equal((await get('?ids=&page=1')).body.product.length, 0);
  for (const query of ['?page=-1', '?limit=0', '?ids=invalid', '?sort=__proto__', '?stock=maybe', '?q=a&q=b']) assert.equal((await get(query)).status, 400, query);
});
test('bounded catalog reads remain correct under concurrent requests', async t => {
  await seed(300);
  const durations = [];
  for (let batch = 0; batch < 5; batch++) await Promise.all(Array.from({ length: 8 }, async (_, i) => {
    const start = performance.now(); const result = await get(`?page=${i + 1}&limit=12&sort=price-asc`);
    durations.push(performance.now() - start); assert.equal(result.status, 200); assert.equal(result.body.product.length, 12); assert.equal(result.body.pagination.total, 300);
  }));
  durations.sort((a, b) => a - b);
  t.diagnostic(`Local replica set: 40 reads, concurrency 8, p95 ${Math.round(durations[Math.ceil(durations.length * .95) - 1])}ms; not a production load result.`);
});
