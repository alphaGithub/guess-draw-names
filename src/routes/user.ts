import { Router } from 'express';
import { getEvent, Submission, User } from '../models';
import { HttpError, parsePairs } from '../game';
import { requireRole } from '../auth';

const router = Router();
router.use(requireRole('user'));

function userId(req: any): string {
  return req.session.userId;
}

router.get('/game', async (req, res) => {
  const event = await getEvent();
  const me = userId(req);
  const isParticipant = event.participants.some((p) => String(p) === me);
  const submission = await Submission.findOne({ user: me });

  const body: Record<string, unknown> = {
    status: event.status,
    isParticipant,
    submitted: Boolean(submission),
    submittedAt: submission?.createdAt ?? null,
  };

  if (isParticipant && event.status !== 'setup') {
    const users = await User.find({ _id: { $in: event.participants } }).sort({ name: 1 });
    body.participants = users.map((u) => ({ id: String(u._id), name: u.name, avatar: u.avatar ?? null }));
  }

  // A player can always see their own submitted guesses (read-only).
  if (submission || event.status === 'published') {
    body.guesses = (submission?.guesses ?? []).map((p) => ({
      giver: String(p.giver),
      receiver: String(p.receiver),
    }));
  }

  if (event.status === 'published' && isParticipant) {
    body.score = submission?.score ?? 0;
    body.total = event.result.length;
    body.result = event.result.map((p) => ({ giver: String(p.giver), receiver: String(p.receiver) }));
  }

  res.json(body);
});

// Who's playing. Before the start: users the admin has enabled so far.
// After the start: the locked-in participants plus whether each has submitted
// (never what they guessed).
router.get('/players', async (req, res) => {
  const event = await getEvent();
  const me = userId(req);
  if (event.status === 'setup') {
    const users = await User.find({ enabled: true }).sort({ name: 1 });
    res.json({
      status: event.status,
      players: users.map((u) => ({ id: String(u._id), name: u.name, avatar: u.avatar ?? null, isMe: String(u._id) === me })),
    });
    return;
  }
  const [users, submissions] = await Promise.all([
    User.find({ _id: { $in: event.participants } }).sort({ name: 1 }),
    Submission.find({ user: { $in: event.participants } }, { user: 1 }),
  ]);
  const submitted = new Set(submissions.map((s) => String(s.user)));
  res.json({
    status: event.status,
    players: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      avatar: u.avatar ?? null,
      isMe: String(u._id) === me,
      submitted: submitted.has(String(u._id)),
    })),
  });
});

router.post('/game/submit', async (req, res) => {
  const event = await getEvent();
  const me = userId(req);
  if (event.status !== 'open') throw new HttpError(409, 'The event is not open for submissions');
  if (!event.participants.some((p) => String(p) === me)) {
    throw new HttpError(403, 'You are not part of this event');
  }
  const guesses = parsePairs(req.body?.guesses, event.participants);
  try {
    await Submission.create({ user: me, guesses });
  } catch (err: any) {
    if (err?.code === 11000) throw new HttpError(409, 'You have already submitted');
    throw err;
  }
  res.status(201).json({ ok: true });
});

export default router;
