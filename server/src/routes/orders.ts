import { Router } from 'express';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();
router.post('/', async (req: AuthRequest, res) => {
  const { items, customerName, phone, notes = '' } = req.body;
  if (!Array.isArray(items) || items.length === 0 || !customerName?.trim() || !phone?.trim()) { res.status(400).json({ message: 'Add items, customer name and phone number.' }); return; }
  const savedItems = [];
  for (const item of items) {
    const product = await Product.findById(item.productId);
    const quantity = Number(item.quantity);
    if (!product || !product.available || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000) { res.status(400).json({ message: 'One or more products are unavailable or have an invalid quantity. Refresh the catalogue.' }); return; }
    const lineTotal = Math.round(product.price * quantity * 100) / 100;
    savedItems.push({ product: product.id, name: product.name, quantity, unitPrice: product.price, priceType: product.priceType, lineTotal });
  }
  const total = Math.round(savedItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const order = await Order.create({ orderNumber: `MMF-${Date.now().toString().slice(-8)}`, customer: req.user?.role === 'customer' ? req.user.id : undefined, customerName: customerName.trim(), phone: phone.trim(), items: savedItems, total, notes: String(notes).slice(0, 1000) });
  res.status(201).json(order);
});
router.patch('/:id/customer-details', async (req, res) => {
  const { customerName, phone, notes = '' } = req.body;
  if (!customerName?.trim() || !phone?.trim()) { res.status(400).json({ message: 'Customer name and phone number are required.' }); return; }
  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404).json({ message: 'Order not found.' }); return; }
  if (order.paymentReference || order.paymentStatus !== 'awaiting-reference' || order.status !== 'placed') {
    res.status(409).json({ message: 'Customer details can no longer be edited because payment verification or order processing has started.' }); return;
  }
  order.customerName = String(customerName).trim().slice(0, 120);
  order.phone = String(phone).trim().slice(0, 30);
  order.notes = String(notes).slice(0, 1000);
  await order.save();
  res.json(order);
});
router.get('/', requireAuth, requireAdmin, async (_req, res) => res.json(await Order.find().populate('customer', 'username displayName').sort({ createdAt: -1 })));
router.patch('/:id/admin', requireAuth, requireAdmin, async (req, res) => {
  const allowedStatus = ['placed', 'confirmed', 'completed', 'cancelled'];
  const allowedPayment = ['pending-verification', 'verified', 'rejected'];
  const updates: Record<string, unknown> = {};
  if (req.body.status && allowedStatus.includes(req.body.status)) updates.status = req.body.status;
  if (req.body.paymentStatus && allowedPayment.includes(req.body.paymentStatus)) updates.paymentStatus = req.body.paymentStatus;
  if (!Object.keys(updates).length) { res.status(400).json({ message: 'No valid order update supplied.' }); return; }
  const order = await Order.findByIdAndUpdate(req.params.id, updates, { new: true });
  if (!order) { res.status(404).json({ message: 'Order not found.' }); return; }
  res.json(order);
});
export default router;
