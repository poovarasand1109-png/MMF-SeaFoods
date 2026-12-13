import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import Product from '../models/Product.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();
const uploadDir = path.resolve('uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({ destination: uploadDir, filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`) });
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) });

router.get('/', async (_req, res) => {
  const products = await Product.find().sort({ category: 1, name: 1 });
  res.json(products);
});
router.post('/upload', requireAuth, requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) { res.status(400).json({ message: 'Choose a JPG, PNG or WebP image up to 5 MB.' }); return; }
  res.status(201).json({ imageUrl: `/uploads/${req.file.filename}` });
});
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { name, localName = '', description = '', category, price, priceType = 'per-kg', imageUrl = '', available = true } = req.body;
  if (!name?.trim() || !['Sea Fish', 'Freshwater Fish', 'Prawns & Shellfish', 'Other Seafood'].includes(category) || !Number.isFinite(Number(price)) || Number(price) < 0 || !['per-kg', 'fixed'].includes(priceType)) {
    res.status(400).json({ message: 'Enter a product name, valid category, non-negative price and price type.' }); return;
  }
  const product = await Product.create({ name: name.trim(), localName, description, category, price: Number(price), priceType, imageUrl, available: Boolean(available), isSample: false });
  res.status(201).json(product);
});
router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const updates = { ...req.body };
  delete updates._id; delete updates.isSample; delete updates.createdAt; delete updates.updatedAt;
  if (updates.price !== undefined && (!Number.isFinite(Number(updates.price)) || Number(updates.price) < 0)) { res.status(400).json({ message: 'Price must be zero or greater.' }); return; }
  if (updates.price !== undefined) updates.price = Number(updates.price);
  const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!product) { res.status(404).json({ message: 'Product not found.' }); return; }
  res.json(product);
});
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) { res.status(404).json({ message: 'Product not found.' }); return; }
  res.json({ message: 'Product deleted.' });
});
export default router;
