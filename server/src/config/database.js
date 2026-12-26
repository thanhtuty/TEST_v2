import mongoose from 'mongoose';

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI là bắt buộc trong môi trường production.');
    }
    console.log('Chưa cấu hình MONGODB_URI; server chạy không có database.');
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Đã kết nối MongoDB');
}

export default connectDatabase;
