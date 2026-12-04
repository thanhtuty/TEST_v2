import 'dotenv/config';
import app from './src/app.js';
import connectDatabase from './src/config/database.js';

const port = process.env.PORT || 5000;

async function start() {
  await connectDatabase();
  app.listen(port, () => console.log(`API đang chạy tại http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Không thể khởi động server:', error.message);
  process.exitCode = 1;
});
