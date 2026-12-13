import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();
router.post('/login', async (req, res) => {
  const username = String(req.body.username ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');
  if (!username || !password) { res.status(400).json({ message: 'Username and password are required.' }); return; }
  const user = await User.findOne({ username, active: true });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) { res.status(401).json({ message: 'Invalid username or password.' }); return; }
  const secret = process.env.JWT_SECRET;
  if (!secret) { res.status(500).json({ message: 'Server authentication is not configured.' }); return; }
  const token = jwt.sign({ id: user.id, role: user.role, username: user.username }, secret, { expiresIn: (process.env.JWT_EXPIRES_IN || '1d') as jwt.SignOptions['expiresIn'] });
  res.json({ token, user: { id: user.id, username: user.username, displayName: user.displayName, role: user.role } });
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await User.findById(req.user?.id).select('_id username displayName role active');
  if (!user || !user.active) { res.status(401).json({ message: 'Account unavailable.' }); return; }
  res.json({ user });
});

router.get('/customers', requireAuth, requireAdmin, async (_req, res) => {
  const users = await User.find({ role: 'customer' }).select('_id username displayName active createdAt').sort({ createdAt: -1 });
  res.json(users);
});

router.post('/customers', requireAuth, requireAdmin, async (req, res) => {
  const username = String(req.body.username ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');
  const displayName = String(req.body.displayName ?? '').trim();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) { res.status(400).json({ message: 'Username must be 3–30 characters (letters, numbers, dot, underscore or hyphen).' }); return; }
  if (password.length < 10) { res.status(400).json({ message: 'Password must be at least 10 characters.' }); return; }
  if (!displayName) { res.status(400).json({ message: 'Customer name is required.' }); return; }
  if (await User.exists({ username })) { res.status(409).json({ message: 'Username already exists.' }); return; }
  const user = await User.create({ username, passwordHash: await bcrypt.hash(password, 12), displayName, role: 'customer' });
  res.status(201).json({ id: user.id, username: user.username, displayName: user.displayName, role: user.role });
});

router.patch('/customers/:id/active', requireAuth, requireAdmin, async (req, res) => {
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'customer' }, { active: Boolean(req.body.active) }, { new: true }).select('_id username displayName active');
  if (!user) { res.status(404).json({ message: 'Customer not found.' }); return; }
  res.json(user);
});

export default router;
