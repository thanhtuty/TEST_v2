import mongoose from 'mongoose';

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    console.log('Chưa cấu hình MONGODB_URI; server chạy không có database.');
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Đã kết nối MongoDB');
}

export default connectDatabase;
