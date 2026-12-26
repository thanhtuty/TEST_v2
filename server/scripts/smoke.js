import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export async function smoke(baseURL, { requireHttps = true, fetchImpl = fetch } = {}) {
  const base = new URL(baseURL);
  assert.ok(!base.username && !base.password && !base.search && !base.hash, 'Use an origin without credentials, query or fragment');
  assert.ok(base.pathname === '/' && ['http:', 'https:'].includes(base.protocol), 'Use the application origin');
  assert.ok(!requireHttps || base.protocol === 'https:', 'A remote staging service must use HTTPS');
  const checks = [];
  async function get(route) {
    const response = await fetchImpl(new URL(route, base), { signal: AbortSignal.timeout(15000), redirect: 'error' });
    return response;
  }
  for (const [route, expected] of [['/api/health', 'ok'], ['/api/ready', 'ready']]) {
    const response = await get(route);
    assert.equal(response.status, 200, `${route}: expected HTTP 200`);
    const data = await response.json();
    assert.equal(data.status, expected, `${route}: wrong status`);
    assert.equal(data.database, 'connected', `${route}: database must be connected`);
    checks.push(route);
  }
  for (const route of ['/', '/san-pham', '/dang-nhap', '/quan-tri']) {
    const response = await get(route);
    assert.equal(response.status, 200, `${route}: expected SPA HTTP 200`);
    assert.match(response.headers.get('content-type') || '', /text\/html/, `${route}: expected HTML`);
    const html = await response.text();
    assert.match(html, /id=["']root["']/, `${route}: missing React root`);
    const assets = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+\.(?:js|css))["']/g)].map(match => match[1]);
    assert.ok(assets.length, `${route}: missing compiled assets`);
    if (route === '/') for (const asset of assets) {
      const file = await get(asset);
      assert.equal(file.status, 200, 'Compiled asset unavailable');
      assert.doesNotMatch(file.headers.get('content-type') || '', /text\/html/, 'Asset incorrectly returns SPA HTML');
    }
    checks.push(route);
  }
  for (const route of ['/api/cart', '/api/order', '/api/user/profile', '/api/admin/product', '/api/admin/order']) {
    assert.equal((await get(route)).status, 401, `${route}: anonymous access must be denied`);
    checks.push(route);
  }
  const missing = await get('/api/smoke-route-that-does-not-exist');
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type') || '', /application\/json/);
  return { status: 'passed', origin: base.origin, checks: checks.length + 1 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const origin = process.argv[2];
    if (!origin) throw new Error('Usage: node scripts/smoke.js https://staging-host [--local]');
    const local = process.argv.includes('--local');
    if (local && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname)) throw new Error('--local is limited to loopback addresses');
    console.log(JSON.stringify(await smoke(origin, { requireHttps: !local })));
  } catch (error) { console.error(`Smoke check failed: ${error.message}`); process.exitCode = 1; }
}
