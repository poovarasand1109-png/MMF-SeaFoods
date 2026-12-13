import mongoose, { Schema } from 'mongoose';

const orderSchema = new Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: Schema.Types.ObjectId, ref: 'User', required: false, default: null },
  customerName: { type: String, required: true },
  phone: { type: String, required: true },
  items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product' }, name: String, quantity: Number, unitPrice: Number, priceType: String, lineTotal: Number }],
  total: { type: Number, required: true },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['placed', 'confirmed', 'completed', 'cancelled'], default: 'placed' },
  paymentStatus: { type: String, enum: ['awaiting-reference', 'pending-verification', 'verified', 'rejected'], default: 'awaiting-reference' },
  paymentReference: { type: String, default: '' },
  paymentSubmittedAt: { type: Date }
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);
