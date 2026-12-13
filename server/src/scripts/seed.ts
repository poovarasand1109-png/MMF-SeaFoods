import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

await connectDatabase();
const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!username || !password || password.length < 12) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD (at least 12 characters) in server/.env before seeding.');
const adminHash = await bcrypt.hash(password, 12);
await User.updateOne({ username }, { $setOnInsert: { username, passwordHash: adminHash, displayName: 'MMF Sea Foods Admin', role: 'admin' } }, { upsert: true });
const samples = [
  { name: 'Anchovy', localName: 'Nethili', category: 'Sea Fish', price: 150, priceType: 'per-kg' },
  { name: 'Barracuda', localName: 'Seela', category: 'Sea Fish', price: 350, priceType: 'per-kg' },
  { name: 'Red Snapper', localName: 'Sankara', category: 'Sea Fish', price: 175, priceType: 'per-kg' },
  { name: 'Sardine', localName: 'Mathi', category: 'Sea Fish', price: 100, priceType: 'per-kg' }
];
for (const item of samples) await Product.updateOne({ name: item.name }, { $setOnInsert: { ...item, available: true, isSample: true, description: "Sample catalogue item. Confirm today's price and availability with MMF Sea Foods." } }, { upsert: true });
console.log('Seed complete: admin account and sample products are ready.');
process.exit(0);
