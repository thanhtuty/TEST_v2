import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: String,
    price: { type: Number, required: true, min: 0 },
    category: String,
    images: [String],
    sizes: [String],
    colors: [String],
    stock: { type: Number, min: 0, validate: Number.isSafeInteger },
    variants: { type: [new mongoose.Schema({
      size: { type: String, required: true, trim: true, maxlength: 50 },
      color: { type: String, required: true, trim: true, maxlength: 100 },
      stock: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    }, { _id: false })], default: undefined },
    isActive: Boolean,
    updatedAt: Date,
  },
  {
    collection: 'products',
    optimisticConcurrency: true,
  }
);

productSchema.index({ isActive: 1, updatedAt: -1, _id: -1 }, { name: 'catalog_active_recent' });
productSchema.index({ isActive: 1, price: 1, _id: 1 }, { name: 'catalog_active_price' });
export default mongoose.model('Product', productSchema);
