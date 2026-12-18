import { Schema, model, Types } from 'mongoose';

export interface Pair {
  giver: Types.ObjectId;
  receiver: Types.ObjectId;
}

const pairSchema = new Schema<Pair>(
  {
    giver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    avatar: { type: String, default: null },
    // one-time password reset link (hash of the token + expiry)
    resetTokenHash: { type: String, default: undefined, index: { sparse: true } },
    resetTokenExpires: { type: Date, default: undefined },
  },
  { timestamps: true },
);
export const User = model('User', userSchema);

export type EventStatus = 'setup' | 'open' | 'closed' | 'published';

// Single event document (key: 'main').
const eventSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    status: { type: String, enum: ['setup', 'open', 'closed', 'published'], default: 'setup' },
    participants: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    result: [pairSchema],
    startedAt: Date,
    closedAt: Date,
    publishedAt: Date,
  },
  { timestamps: true },
);
export const GameEvent = model('Event', eventSchema);

const submissionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    guesses: [pairSchema],
    score: { type: Number, default: null },
  },
  { timestamps: true },
);
export const Submission = model('Submission', submissionSchema);

export async function getEvent() {
  return GameEvent.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: { key: 'main' } },
    { upsert: true, returnDocument: 'after' },
  );
}
