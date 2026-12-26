import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },

  size: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
  },

  color: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },

  quantity: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: Number.isSafeInteger,
      message: "Số lượng phải là số nguyên dương hợp lệ",
    },
  },
});

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    collection: "carts",
    timestamps: true,

    // save() kiểm tra __v để phát hiện thay đổi đồng thời.
    optimisticConcurrency: true,
  }
);

// Một tài khoản chỉ có một giỏ.
cartSchema.index({ userId: 1 }, { unique: true });

export default mongoose.model("Cart", cartSchema);