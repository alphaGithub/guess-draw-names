import { Types } from 'mongoose';
import { Submission, type Pair } from './models';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Validates a full giver -> receiver mapping over the participants:
 * every participant gives exactly once, receives exactly once, nobody draws themselves.
 */
export function parsePairs(input: unknown, participants: Types.ObjectId[]): Pair[] {
  if (!Array.isArray(input)) throw new HttpError(400, 'pairs must be an array');
  const ids = new Set(participants.map(String));
  const givers = new Set<string>();
  const receivers = new Set<string>();
  const pairs: Pair[] = [];

  for (const item of input) {
    const giver = String(item?.giver ?? '');
    const receiver = String(item?.receiver ?? '');
    if (!ids.has(giver) || !ids.has(receiver)) throw new HttpError(400, 'Unknown participant in pairs');
    if (giver === receiver) throw new HttpError(400, 'Nobody can be matched with themselves');
    if (givers.has(giver)) throw new HttpError(400, 'Each giver can appear only once');
    if (receivers.has(receiver)) throw new HttpError(400, 'Each receiver can be picked only once');
    givers.add(giver);
    receivers.add(receiver);
    pairs.push({ giver: new Types.ObjectId(giver), receiver: new Types.ObjectId(receiver) });
  }
  if (givers.size !== ids.size) throw new HttpError(400, 'Every participant needs a match');
  return pairs;
}

export function scoreGuesses(guesses: Pair[], result: Pair[]): number {
  const actual = new Map(result.map((p) => [String(p.giver), String(p.receiver)]));
  return guesses.filter((g) => actual.get(String(g.giver)) === String(g.receiver)).length;
}

export async function recomputeScores(result: Pair[]) {
  const submissions = await Submission.find();
  await Promise.all(
    submissions.map((s) => {
      s.score = scoreGuesses(s.guesses, result);
      return s.save();
    }),
  );
}
