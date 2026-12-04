import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: String,
    email: String,
    phone: String,

    passwordHash: {
      type: String,
      select: false,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
    },

    resetPasswordExpiresAt: {
      type: Date,
      select: false,
    },
    role: String,
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

export default mongoose.model('User', userSchema);