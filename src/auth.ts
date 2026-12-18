import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config';

export type Session = { role: 'admin' } | { role: 'user'; userId: string };

const COOKIE = 'session';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function setSession(res: Response, session: Session) {
  const token = jwt.sign(session, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: MAX_AGE_MS,
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE);
}

export function readSession(req: Request): Session | null {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  try {
    const { role, userId } = jwt.verify(token, config.jwtSecret) as any;
    if (role === 'admin') return { role };
    if (role === 'user' && userId) return { role, userId };
  } catch {
    /* invalid or expired */
  }
  return null;
}

declare global {
  namespace Express {
    interface Request {
      session?: Session;
    }
  }
}

export function requireRole(role: Session['role']) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = readSession(req);
    if (!session || session.role !== role) {
      res.status(401).json({ error: 'Not authorized' });
      return;
    }
    req.session = session;
    next();
  };
}
