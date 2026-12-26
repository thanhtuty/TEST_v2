import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
    authVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    collection: 'auth_sessions',
  }
);

// MongoDB tự dọn session hết hạn sau một khoảng thời gian.
// Middleware vẫn phải kiểm tra expiresAt trong mỗi request.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Session', sessionSchema);
