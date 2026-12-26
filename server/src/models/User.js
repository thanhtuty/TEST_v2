import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true, required: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, required: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30 },
    authVersion: { type: Number, default: 0, select: false },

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
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

userSchema.index({ email: 1 }, { name: 'email_unique_ci', unique: true, collation: { locale: 'en', strength: 2 } });
export default mongoose.model('User', userSchema);
