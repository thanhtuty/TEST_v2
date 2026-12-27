import mongoose from 'mongoose';

async function connectDatabase({ quiet = false, readOnly = false } = {}) {
  if (!process.env.MONGODB_URI) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI là bắt buộc trong môi trường production.');
    }
    console.log('Chưa cấu hình MONGODB_URI; server chạy không có database.');
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000,
    ...(readOnly ? { autoIndex: false, autoCreate: false } : {}),
  });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') {
    await mongoose.disconnect();
    throw new Error('MongoDB replica set is required for atomic checkout.');
  }
  if (!quiet) console.log('Đã kết nối MongoDB');
}

export default connectDatabase;
