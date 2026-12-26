import 'dotenv/config';
import app from './src/app.js';
import connectDatabase from './src/config/database.js';
import Cart from './src/models/Cart.js';

const port = process.env.PORT || 5000;

async function start() {
  await connectDatabase();
  // Tạo unique index giỏ hàng trước khi nhận request có database.
  if (process.env.MONGODB_URI) await Cart.createIndexes();
  app.listen(port, () => console.log(`API đang chạy tại http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Không thể khởi động server:', error.message);
  process.exitCode = 1;
});
