import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: String,
    price: { type: Number, required: true, min: 0 },
    category: String,
    images: [String],
    sizes: [String],
    colors: [String],
    stock: { type: Number, min: 0 },
    isActive: Boolean,
    updatedAt: Date,
  },
  {
    collection: 'products',
  }
);

export default mongoose.model('Product', productSchema);