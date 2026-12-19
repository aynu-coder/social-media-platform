import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { and, eq, gt } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { userSessions, users } from '../db/schema.ts';
import {
  SESSION_COOKIE_NAME,
  hashSessionToken,
  isTrustedCsrfRequest,
  parseCookieHeader,
} from '../utils/auth-crypto.ts';

export interface VerifiedUserContext {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken | VerifiedUserContext;
  authSource?: 'firebase' | 'session';
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function resolveSessionUser(req: AuthRequest): Promise<VerifiedUserContext | null> {
  const cookies = parseCookieHeader(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      sessionId: userSessions.id,
      uid: users.uid,
      email: users.email,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    uid: row.uid,
    email: row.email,
    name: row.fullName,
    picture: row.avatarUrl,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Unauthorized: Empty token' });
      return;
    }

    try {
      req.user = await adminAuth.verifyIdToken(token);
      req.authSource = 'firebase';
      next();
      return;
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }
  }

  try {
    const sessionUser = await resolveSessionUser(req);
    if (!sessionUser) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }

    if (MUTATION_METHODS.has(req.method.toUpperCase()) && !isTrustedCsrfRequest(req.headers)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }

    req.user = sessionUser;
    req.authSource = 'session';
    next();
  } catch (error) {
    console.error('Error verifying session cookie:', error);
    res.status(500).json({ error: 'Unable to verify your session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        req.user = await adminAuth.verifyIdToken(token);
        req.authSource = 'firebase';
        next();
        return;
      } catch {
        // Ignore invalid optional token and fall through to cookie/guest
      }
    }
  }

  try {
    const sessionUser = await resolveSessionUser(req);
    if (sessionUser) {
      req.user = sessionUser;
      req.authSource = 'session';
    }
  } catch {
    // Continue as guest on transient read issues
  }
  next();
};
