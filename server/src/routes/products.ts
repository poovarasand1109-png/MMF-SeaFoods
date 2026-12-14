import { Router } from 'express';
import multer from 'multer';
import Product from '../models/Product.js';
import cloudinary from '../config/cloudinary.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Choose a JPG, PNG or WebP image up to 5 MB.'));
      return;
    }
    cb(null, true);
  },
});

function uploadToCloudinary(file: Express.Multer.File): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'mmf-seafoods/products', resource_type: 'image' },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error || new Error('Cloudinary did not return an image URL.'));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(file.buffer);
  });
}

router.get('/', async (_req, res, next) => {
  try {
    const products = await Product.find().sort({ category: 1, name: 1 });
    res.json(products);
  } catch (error) {
    next(error);
  }
});

router.post('/upload', requireAuth, requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: 'Choose a JPG, PNG or WebP image up to 5 MB.' });
      return;
    }
    const imageUrl = await uploadToCloudinary(req.file);
    res.status(201).json({ imageUrl });
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, localName = '', description = '', category, price, priceType = 'per-kg', imageUrl = '', available = true } = req.body;
    if (!name?.trim() || !['Sea Fish', 'Freshwater Fish', 'Prawns & Shellfish', 'Other Seafood'].includes(category) || !Number.isFinite(Number(price)) || Number(price) < 0 || !['per-kg', 'fixed'].includes(priceType)) {
      res.status(400).json({ message: 'Enter a product name, valid category, non-negative price and price type.' });
      return;
    }
    const product = await Product.create({ name: name.trim(), localName, description, category, price: Number(price), priceType, imageUrl, available: Boolean(available), isSample: false });
    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    delete updates.isSample;
    delete updates.createdAt;
    delete updates.updatedAt;
    if (updates.price !== undefined && (!Number.isFinite(Number(updates.price)) || Number(updates.price) < 0)) {
      res.status(400).json({ message: 'Price must be zero or greater.' });
      return;
    }
    if (updates.price !== undefined) updates.price = Number(updates.price);
    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!product) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }
    res.json(product);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }
    res.json({ message: 'Product deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;
