import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { isValidObjectId } from 'mongoose';
import { config } from '../config';
import { getEvent, Submission, User } from '../models';
import { HttpError, parsePairs, recomputeScores } from '../game';
import { requireRole } from '../auth';
import { parseAvatar } from '../avatars';
import { newResetToken } from '../passwordReset';

const router = Router();
router.use(requireRole('admin'));

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

function validPassword(pw: unknown): pw is string {
  return typeof pw === 'string' && pw.length >= 4;
}

router.get('/users', async (_req, res) => {
  const [users, event, submissions] = await Promise.all([
    User.find().sort({ name: 1 }),
    getEvent(),
    Submission.find({}, { user: 1, score: 1, createdAt: 1 }),
  ]);
  const participants = new Set(event.participants.map(String));
  const subs = new Map(submissions.map((s) => [String(s.user), s]));
  res.json(
    users.map((u) => ({
      id: String(u._id),
      name: u.name,
      username: u.username,
      avatar: u.avatar ?? null,
      enabled: u.enabled,
      participant: participants.has(String(u._id)),
      submitted: subs.has(String(u._id)),
      score: subs.get(String(u._id))?.score ?? null,
    })),
  );
});

router.post('/users', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const { password } = req.body ?? {};
  if (!name) throw new HttpError(400, 'Name is required');
  if (!USERNAME_RE.test(username)) {
    throw new HttpError(400, 'Username must be 3-32 chars: letters, numbers, . _ -');
  }
  if (username === config.adminUser) throw new HttpError(400, 'That username is reserved');
  if (!validPassword(password)) throw new HttpError(400, 'Password must be at least 4 characters');
  const avatar = parseAvatar(req.body?.avatar ?? null);
  if (avatar === undefined) throw new HttpError(400, 'Unknown avatar');
  try {
    const user = await User.create({ name, username, avatar, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ id: String(user._id) });
  } catch (err: any) {
    if (err?.code === 11000) throw new HttpError(409, 'Username already exists');
    throw err;
  }
});

router.patch('/users/:id', async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  const { name, password, enabled } = req.body ?? {};
  if (req.body && 'avatar' in req.body) {
    const avatar = parseAvatar(req.body.avatar);
    if (avatar === undefined) throw new HttpError(400, 'Unknown avatar');
    user.avatar = avatar;
  }
  if (name !== undefined) {
    if (!String(name).trim()) throw new HttpError(400, 'Name cannot be empty');
    user.name = String(name).trim();
  }
  if (password !== undefined) {
    if (!validPassword(password)) throw new HttpError(400, 'Password must be at least 4 characters');
    user.passwordHash = await bcrypt.hash(password, 10);
  }
  if (enabled !== undefined) {
    const event = await getEvent();
    if (event.status !== 'setup') {
      throw new HttpError(409, 'Players are locked once the event has started');
    }
    user.enabled = Boolean(enabled);
  }
  await user.save();
  res.json({ ok: true });
});

router.delete('/users/:id', async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
  const event = await getEvent();
  if (event.participants.some((p) => String(p) === req.params.id)) {
    throw new HttpError(409, 'Cannot delete a player in the current event; reset the event first');
  }
  await User.deleteOne({ _id: req.params.id });
  await Submission.deleteOne({ user: req.params.id });
  res.json({ ok: true });
});

// Create a one-time password reset link for a user (valid 15 minutes; replaces any older link).
router.post('/users/:id/reset-link', async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  const { token, hash, expiresAt } = newResetToken();
  user.resetTokenHash = hash;
  user.resetTokenExpires = expiresAt;
  await user.save();
  res.status(201).json({ token, expiresAt });
});

// Clear one player's submitted guesses so they can guess again (only while guessing is open).
router.delete('/users/:id/submission', async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
  const event = await getEvent();
  if (event.status !== 'open') throw new HttpError(409, 'Guesses can only be reset while guessing is open');
  if (!event.participants.some((p) => String(p) === req.params.id)) {
    throw new HttpError(404, 'That user is not playing in this event');
  }
  const { deletedCount } = await Submission.deleteOne({ user: req.params.id });
  if (!deletedCount) throw new HttpError(404, 'This player has no guesses to reset');
  res.json({ ok: true });
});

router.get('/event', async (_req, res) => {
  const event = await getEvent();
  const users = await User.find({ _id: { $in: event.participants } }).sort({ name: 1 });
  res.json({
    status: event.status,
    startedAt: event.startedAt ?? null,
    closedAt: event.closedAt ?? null,
    publishedAt: event.publishedAt ?? null,
    participants: users.map((u) => ({ id: String(u._id), name: u.name, avatar: u.avatar ?? null })),
    result: event.result.map((p) => ({ giver: String(p.giver), receiver: String(p.receiver) })),
  });
});

router.post('/event/start', async (_req, res) => {
  const event = await getEvent();
  if (event.status !== 'setup') throw new HttpError(409, 'The event has already started');
  const players = await User.find({ enabled: true }, { _id: 1 });
  if (players.length < 3) throw new HttpError(400, 'Need at least 3 enabled users to start');
  event.participants = players.map((p) => p._id) as any;
  event.status = 'open';
  event.startedAt = new Date();
  await event.save();
  res.json({ ok: true });
});

router.post('/event/close', async (_req, res) => {
  const event = await getEvent();
  if (event.status !== 'open') throw new HttpError(409, 'Only an open event can be closed');
  event.status = 'closed';
  event.closedAt = new Date();
  await event.save();
  res.json({ ok: true });
});

// Enter (or correct) the real pairs; closes submissions and publishes scores.
router.post('/event/result', async (req, res) => {
  const event = await getEvent();
  if (event.status === 'setup') throw new HttpError(409, 'The event has not started');
  const result = parsePairs(req.body?.pairs, event.participants);
  if (event.status === 'open') event.closedAt = new Date();
  event.result = result as any;
  event.status = 'published';
  event.publishedAt = new Date();
  await event.save();
  await recomputeScores(result);
  res.json({ ok: true });
});

router.post('/event/reset', async (_req, res) => {
  const event = await getEvent();
  await Submission.deleteMany({});
  event.status = 'setup';
  event.participants = [];
  event.result = [] as any;
  event.startedAt = event.closedAt = event.publishedAt = undefined;
  await event.save();
  res.json({ ok: true });
});

export default router;
