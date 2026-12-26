import assert from 'node:assert/strict';
import test from 'node:test';
import User from '../src/models/User.js';
import { registerCustomer, loginCustomer } from '../src/controllers/client/auth.controller.js';
import app from '../src/app.js';

function response() {
  return { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; return this; } };
}

test('invalid registration is rejected before database access', async (t) => {
  const create = t.mock.method(User, 'create', () => { throw new Error('unexpected database write'); });
  for (const body of [
    {},
    { fullName: 'A', email: 'invalid', password: '12345678' },
    { fullName: 'A', email: 'a@example.com', password: 'short' },
    { fullName: ' ', email: 'a@example.com', password: '12345678' },
  ]) {
    const res = response();
    await registerCustomer({ body }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(create.mock.callCount(), 0);
});

test('invalid login is rejected without database access', async (t) => {
  const find = t.mock.method(User, 'findOne', () => { throw new Error('unexpected database read'); });
  const res = response();
  await loginCustomer({ body: { email: {}, password: '12345678' } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(find.mock.callCount(), 0);
});

test('HTTP auth rate limit returns 429 and does not block logout or resource validation', async t => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  for (let i = 0; i < 60; i++) {
    const result = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(result.status, 400);
    await result.json();
  }
  const limited = await fetch(base + '/auth/login', { method: 'POST' });
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('ratelimit'));
  assert.equal((await fetch(base + '/auth/logout', { method: 'POST' })).status, 401);
  assert.equal((await fetch(base + '/product/not-an-id')).status, 400);
});
