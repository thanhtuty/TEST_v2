import 'dotenv/config';
import app from './src/app.js';
import connectDatabase from './src/config/database.js';
import Cart from './src/models/Cart.js';
import User from './src/models/User.js';
import Order from './src/models/Order.js';
import Session from './src/models/Session.js';
import Product from './src/models/Product.js';
import mongoose from 'mongoose';

const port = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  await connectDatabase();
  // Tạo unique index giỏ hàng trước khi nhận request có database.
  if (process.env.MONGODB_URI) await Promise.all([Cart.createIndexes(), User.createIndexes(), Order.createIndexes(), Session.createIndexes(), Product.createIndexes()]);
  const server = app.listen(port, () => console.log(`API đang chạy tại http://localhost:${port}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
    server.close(async () => { await mongoose.disconnect(); process.exitCode = 0; });
    setTimeout(() => process.exit(1), 10000).unref();
  });
}

start().catch(async (error) => {
  console.error('Không thể khởi động server:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
