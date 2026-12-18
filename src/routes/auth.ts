import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { timingSafeEqual } from 'node:crypto';
import { config } from '../config';
import { User } from '../models';
import { clearSession, readSession, requireRole, setSession } from '../auth';
import { hashResetToken, isWellFormedToken } from '../passwordReset';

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

const LINK_INVALID = 'This reset link is invalid or has expired. Ask the admin for a new one.';

// Check a reset link before showing the form.
router.get('/reset/:token', async (req, res) => {
  const { token } = req.params;
  const user = isWellFormedToken(token)
    ? await User.findOne({ resetTokenHash: hashResetToken(token), resetTokenExpires: { $gt: new Date() } })
    : null;
  if (!user) {
    res.status(410).json({ error: LINK_INVALID });
    return;
  }
  res.json({ name: user.name, avatar: user.avatar ?? null, expiresAt: user.resetTokenExpires });
});

// Use a reset link: set the new password and burn the token in one atomic update.
router.post('/reset', async (req, res) => {
  const token = req.body?.token;
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 4) {
    res.status(400).json({ error: 'Password must be at least 4 characters' });
    return;
  }
  if (!isWellFormedToken(token)) {
    res.status(410).json({ error: LINK_INVALID });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.findOneAndUpdate(
    { resetTokenHash: hashResetToken(token), resetTokenExpires: { $gt: new Date() } },
    { $set: { passwordHash }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } },
  );
  if (!user) {
    res.status(410).json({ error: LINK_INVALID });
    return;
  }
  res.json({ ok: true, username: user.username });
});

// Logged-in player changes their own password (must confirm the current one).
router.post('/password', requireRole('user'), async (req, res) => {
  const currentPassword = req.body?.currentPassword;
  const newPassword = req.body?.newPassword;
  if (typeof currentPassword !== 'string' || !currentPassword) {
    res.status(400).json({ error: 'Enter your current password' });
    return;
  }
  if (typeof newPassword !== 'string' || newPassword.length < 4) {
    res.status(400).json({ error: 'New password must be at least 4 characters' });
    return;
  }
  const session = req.session as { role: 'user'; userId: string };
  const user = await User.findById(session.userId);
  if (!user) {
    clearSession(res);
    res.status(401).json({ error: 'Not logged in' });
    return;
  }
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    res.status(400).json({ error: 'Your current password is incorrect' });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'New password must be different from the current one' });
    return;
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  // any outstanding admin reset link is no longer needed
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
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
