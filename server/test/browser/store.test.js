import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import path from 'node:path';
import fs from 'node:fs/promises';
import User from '../../src/models/User.js';
import Session from '../../src/models/Session.js';
import Product from '../../src/models/Product.js';
import Cart from '../../src/models/Cart.js';
import Order from '../../src/models/Order.js';
import { smoke } from '../../scripts/smoke.js';

test('browser: admin creates variants, customer registers/orders/cancels, admin processes another order', { timeout: 120000 }, async t => {
  process.env.APP_ENV = 'staging';
  process.env.JWT_SECRET = 'browser-test-secret-at-least-32-characters';
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  t.after(async () => { await mongoose.disconnect(); await repl.stop(); });
  await mongoose.connect(repl.getUri());
  await Promise.all([User, Session, Product, Cart, Order].map(m => m.init()));
  await User.create({ fullName: 'Admin', email: 'admin@example.test', role: 'admin', passwordHash: await argon2.hash('Password123!') });
  process.env.STATIC_DIR = path.resolve('../client/dist');
  const { default: host } = await import('../../src/app.js');
  const server = host.listen(0, '127.0.0.1');
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await smoke(base, { requireHttps: false })).checks, 12);
  assert.equal((await fetch(base)).headers.get('x-robots-tag'), 'noindex, nofollow');
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}) });
  const admin = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  const failures = [];
  for (const p of [admin, page]) p.on('pageerror', error => errors.push(error.message));
  for (const p of [admin, page]) p.on('response', async response => {
    if (response.url().includes('/api/') && response.status() >= 400 && !(response.url().endsWith('/api/cart') && response.status() === 404)) failures.push(`${response.status()} ${response.url()} ${await response.text().catch(() => '')}`);
  });
  const results = path.resolve('test-results');
  await fs.mkdir(results, { recursive: true });
  t.after(async () => {
    if (!page.isClosed()) await page.screenshot({ path: path.join(results, 'customer.png'), fullPage: true });
    if (!admin.isClosed()) await admin.screenshot({ path: path.join(results, 'admin.png'), fullPage: true });
    if (failures.length) console.error(failures.join('\n'));
    await browser.close();
  });

  await admin.goto(base + '/quan-tri');
  await admin.getByLabel('Email', { exact: true }).fill('admin@example.test');
  await admin.getByLabel('Mật khẩu', { exact: true }).fill('Password123!');
  await admin.getByRole('button', { name: 'Vào trang quản trị' }).click();
  await admin.getByRole('button', { name: /^Sản phẩm/ }).click();
  await admin.getByRole('button', { name: 'Thêm sản phẩm', exact: true }).click();
  await admin.getByLabel('Tên sản phẩm').fill('Browser Shirt');
  await admin.getByLabel('Giá bán (VNĐ)').fill('150000');
  await admin.getByLabel('Kích cỡ 1', { exact: true }).fill('M');
  await admin.getByLabel('Màu sắc 1', { exact: true }).fill('Black');
  await admin.getByLabel('Tồn kho 1', { exact: true }).fill('2');
  await admin.getByRole('button', { name: 'Thêm biến thể' }).click();
  await admin.getByLabel('Kích cỡ 2', { exact: true }).fill('L');
  await admin.getByLabel('Màu sắc 2', { exact: true }).fill('Black');
  await admin.getByLabel('Tồn kho 2', { exact: true }).fill('5');
  await admin.getByRole('button', { name: 'Lưu sản phẩm' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  const product = await Product.findOne({ name: 'Browser Shirt' });
  assert.ok(product);

  await page.goto(base + '/dang-ky');
  await page.getByLabel('Họ và tên', { exact: true }).fill('Browser Customer');
  await page.getByLabel('Số điện thoại', { exact: true }).fill('0901234567');
  await page.getByLabel('Email', { exact: true }).fill('customer@example.test');
  await page.locator('input[name="password"]').fill('Password123!');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page).toHaveURL(base + '/dang-nhap');
  await page.getByLabel('Email', { exact: true }).fill('customer@example.test');
  await page.locator('input[name="password"]').fill('Password123!');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(base + '/tai-khoan');
  await page.getByLabel('Họ và tên', { exact: true }).fill('Updated Customer');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByRole('heading', { name: 'Xin chào, Updated Customer.' })).toBeVisible();

  async function order(loseResponse = false) {
    await page.goto(base + `/san-pham/${product._id}`);
    await expect(page.getByText('Còn 2 sản phẩm cho lựa chọn này', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'L', exact: true }).click();
    await expect(page.getByText('Còn 5 sản phẩm cho lựa chọn này', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'M', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm vào giỏ' }).click();
    await page.getByRole('link', { name: 'Xem giỏ hàng', exact: true }).click();
    await page.getByRole('link', { name: 'Tiến hành đặt hàng' }).click();
    await page.getByLabel('Địa chỉ nhận hàng').fill('10 Test Street, Test City');
    if (loseResponse) await page.route('**/api/order', async route => {
      await route.fetch(); // Commit the order, then simulate losing the HTTP response.
      await route.abort('failed');
    }, { times: 1 });
    await page.getByRole('button', { name: 'Xác nhận đặt hàng' }).click();
    if (loseResponse) {
      await expect(page.getByRole('heading', { name: 'Kiểm tra yêu cầu đặt hàng trước đó' })).toBeVisible();
      await page.reload();
      await page.getByRole('button', { name: 'Kiểm tra kết quả đặt hàng' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Cảm ơn bạn đã chọn MODENA!' })).toBeVisible();
  }
  await order();
  assert.equal((await Product.findById(product._id)).variants[0].stock, 1);
  await page.locator('#main').getByRole('link', { name: 'Theo dõi đơn hàng' }).click();
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận hủy' }).click();
  await expect(page.locator('.order-card .status-cancelled')).toBeVisible();
  assert.equal((await Product.findById(product._id)).variants[0].stock, 2);
  await order(true);
  assert.equal(await Order.countDocuments(), 2);

  await admin.reload();
  await admin.getByRole('button', { name: /^Đơn hàng/ }).click();
  const pending = admin.locator('tr').filter({ has: admin.locator('.status-pending') });
  await pending.getByRole('button').click();
  for (const label of ['Đã xác nhận', 'Đang giao hàng', 'Đã hoàn tất']) {
    // The completed label in the shared status dictionary is "Hoàn tất".
    const name = label === 'Đã hoàn tất' ? 'Hoàn tất' : label;
    await admin.getByRole('dialog').getByRole('button', { name, exact: true }).click();
    await admin.getByRole('button', { name: 'Xác nhận cập nhật' }).click();
    await expect(admin.getByRole('dialog').locator('.status-badge')).toHaveText(name);
  }
  await page.goto(base + '/don-hang');
  await expect(page.locator('.order-card .status-completed')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Đơn hàng của bạn.' })).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await admin.getByRole('dialog').getByRole('button', { name: /Đóng/ }).click();
  await admin.getByRole('button', { name: /^Sản phẩm/ }).click();
  await admin.getByRole('button', { name: 'Sửa', exact: true }).click();
  await expect(admin.getByLabel('Tồn kho 1', { exact: true })).toHaveValue('1');
  await admin.getByLabel('Tồn kho 2', { exact: true }).fill('4');
  await admin.getByRole('button', { name: 'Lưu sản phẩm' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  assert.equal((await Product.findById(product._id)).stock, 5);
  await admin.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(admin.getByRole('button', { name: 'Vào trang quản trị' })).toBeVisible();
  assert.equal(errors.length, 0, errors.join('\n'));
});
