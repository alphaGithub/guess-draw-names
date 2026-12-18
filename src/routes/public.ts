import { Router } from 'express';
import { getEvent, Submission, User } from '../models';

const router = Router();

// Shareable leaderboard: only reveals data once results are published.
router.get('/leaderboard', async (_req, res) => {
  const event = await getEvent();
  if (event.status !== 'published') {
    res.json({ status: event.status });
    return;
  }
  const [users, submissions] = await Promise.all([
    User.find({ _id: { $in: event.participants } }),
    Submission.find({ user: { $in: event.participants } }),
  ]);
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  const avatars = new Map(users.map((u) => [String(u._id), u.avatar ?? null]));
  const scores = new Map(submissions.map((s) => [String(s.user), s.score ?? 0]));

  const rows = event.participants
    .map((id) => ({
      name: names.get(String(id)) ?? 'Unknown',
      avatar: avatars.get(String(id)) ?? null,
      score: scores.get(String(id)) ?? 0,
      submitted: scores.has(String(id)),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  let rank = 0;
  const ranked = rows.map((row, i) => {
    if (i === 0 || row.score !== rows[i - 1].score) rank = i + 1;
    return { rank, ...row };
  });

  res.json({
    status: event.status,
    total: event.result.length,
    publishedAt: event.publishedAt,
    leaderboard: ranked,
    pairs: event.result.map((p) => ({
      giver: names.get(String(p.giver)) ?? 'Unknown',
      giverAvatar: avatars.get(String(p.giver)) ?? null,
      receiver: names.get(String(p.receiver)) ?? 'Unknown',
      receiverAvatar: avatars.get(String(p.receiver)) ?? null,
    })),
  });
});

export default router;
