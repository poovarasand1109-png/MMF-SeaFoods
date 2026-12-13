import mongoose, { Schema } from 'mongoose';

const productSchema = new Schema({
  name: { type: String, required: true, trim: true },
  localName: { type: String, default: '' },
  description: { type: String, default: '' },
  category: { type: String, enum: ['Sea Fish', 'Freshwater Fish', 'Prawns & Shellfish', 'Other Seafood'], required: true },
  price: { type: Number, required: true, min: 0 },
  priceType: { type: String, enum: ['per-kg', 'fixed'], required: true, default: 'per-kg' },
  imageUrl: { type: String, default: '' },
  available: { type: Boolean, default: true },
  isSample: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
