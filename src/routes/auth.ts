import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { timingSafeEqual } from 'node:crypto';
import { config } from '../config';
import { User } from '../models';
import { clearSession, readSession, setSession } from '../auth';

const router = Router();

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

router.post('/login', async (req, res) => {
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  if (username === config.adminUser) {
    if (!safeEqual(password, config.adminPassword)) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }
    setSession(res, { role: 'admin' });
    res.json({ role: 'admin' });
    return;
  }

  const user = await User.findOne({ username });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: 'Invalid username or password' });
    return;
  }
  setSession(res, { role: 'user', userId: String(user._id) });
  res.json({ role: 'user' });
});

router.post('/logout', (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: 'Not logged in' });
    return;
  }
  if (session.role === 'admin') {
    res.json({ role: 'admin', name: 'Admin' });
    return;
  }
  const user = await User.findById(session.userId);
  if (!user) {
    clearSession(res);
    res.status(401).json({ error: 'Not logged in' });
    return;
  }
  res.json({ role: 'user', name: user.name, username: user.username, avatar: user.avatar ?? null });
});

export default router;
