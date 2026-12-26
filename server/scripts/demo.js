import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import { inventoryFields } from '../src/services/inventory.js';

// Isolated, disposable local demo; never loads .env or connects to an existing database.
const port = Number(process.env.DEMO_PORT || 8080);
process.env.STATIC_DIR = path.resolve('../client/dist');
process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
process.env.NODE_ENV = 'development';
process.env.CLIENT_URL = `http://localhost:${port}`;
process.env.LOG_REQUESTS = 'false';
for (const name of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'MONGODB_URI']) delete process.env[name];
let repl, server;
try {
  await fs.access(path.join(process.env.STATIC_DIR, 'index.html'));
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([User, Session, Product, Cart, Order].map(m => m.init()));
  await User.create({ fullName: 'Demo Admin', email: 'admin@modena.local', passwordHash: await argon2.hash('DemoAdmin123!'), role: 'admin' });
  await Product.create([
    { name: 'Áo polo MODENA', category: 'Áo', description: 'Sản phẩm mẫu để kiểm tra giỏ hàng và đặt COD.', price: 250000, isActive: true,
      ...inventoryFields([{ size: 'M', color: 'Đen', stock: 5 }, { size: 'L', color: 'Đen', stock: 3 }, { size: 'M', color: 'Trắng', stock: 2 }]) },
    { name: 'Quần dài MODENA', category: 'Quần', price: 450000, isActive: true,
      ...inventoryFields([{ size: 'M', color: 'Be', stock: 4 }, { size: 'L', color: 'Be', stock: 6 }]) },
  ]);
  const { default: app } = await import('../src/app.js');
  server = app.listen(port, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  console.log(`Local demo: http://localhost:${port}\nAdmin: admin@modena.local / DemoAdmin123!\nDatabase is temporary and deleted when stopped. Press Ctrl+C to stop.`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    await repl.stop();
  });
} catch (error) {
  console.error(error.message);
  await mongoose.disconnect();
  await repl?.stop();
  process.exitCode = 1;
}
