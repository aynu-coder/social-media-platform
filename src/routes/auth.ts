import crypto from 'crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { and, count, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { follows, groupMembers, userSessions, users } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { uploadImage } from '../middleware/upload.ts';
import { generateAnonymousAlias, isSafeUrl, slugify } from '../utils/security.ts';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  buildClearSessionCookie,
  buildSessionCookie,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isHttpsRequest,
  isValidEmail,
  normalizeEmail,
  parseCookieHeader,
  verifyPassword,
} from '../utils/auth-crypto.ts';
import { deleteUploadedAsset, uploadImageAsset } from '../services/storage.ts';

const router = Router();

const authAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name (at least 2 characters).').max(80),
  email: z.string().trim().max(254).refine(isValidEmail, 'Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const loginSchema = z.object({
  email: z.string().trim().max(254).refine(isValidEmail, 'Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.').max(128),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  username: z.string().trim().min(2).max(40).optional(),
  bio: z.string().trim().max(500).optional(),
  headline: z.string().trim().max(120).optional(),
  location: z.string().trim().max(100).optional(),
  anonymousAlias: z.string().trim().min(3).max(40).optional(),
  themeColor: z.enum(['coral', 'rose', 'sage', 'plum', 'amber']).optional(),
  interests: z.union([z.array(z.string().trim().max(40)).max(12), z.string()]).optional(),
  skills: z.union([z.array(z.string().trim().max(40)).max(15), z.string()]).optional(),
  onboardingComplete: z.union([z.boolean(), z.string()]).optional(),
});

const verifySchema = z.object({
  method: z.enum(['invite_code', 'org_email', 'document_review']),
  inviteCode: z.string().trim().max(40).optional(),
  verificationNote: z.string().trim().max(240).optional(),
  pledgeAccepted: z.union([z.boolean(), z.string()]),
});

function sanitizeCurrentUser(u: typeof users.$inferSelect) {
  const { verificationProofUrl, passwordHash, ...safeUser } = u;
  return {
    ...safeUser,
    hasVerificationProof: Boolean(verificationProofUrl),
    hasPassword: Boolean(passwordHash),
  };
}

async function createAndAttachSession(req: AuthRequest, res: Response, userId: number) {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(userSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  const isHttps = isHttpsRequest(req.headers, Boolean(req.secure));
  res.setHeader('Set-Cookie', buildSessionCookie(rawToken, isHttps));
}

async function buildUserPayload(user: typeof users.$inferSelect) {
  const [[followersRow], [followingRow], joinedGroups] = await Promise.all([
    db.select({ value: count() }).from(follows).where(eq(follows.followingId, user.id)),
    db.select({ value: count() }).from(follows).where(eq(follows.followerId, user.id)),
    db.select({ groupId: groupMembers.groupId }).from(groupMembers).where(eq(groupMembers.userId, user.id)),
  ]);

  return {
    ...sanitizeCurrentUser(user),
    followersCount: Number(followersRow?.value ?? 0),
    followingCount: Number(followingRow?.value ?? 0),
    joinedGroupIds: joinedGroups.map((g) => g.groupId),
  };
}

router.post('/register', async (req: AuthRequest, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkAuthRateLimit(`register:${clientIp}`)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again shortly.' });
      return;
    }

    await ensureSeededOnce();
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
      return;
    }

    const email = normalizeEmail(parsed.data.email);
    const fullName = parsed.data.fullName;

    const existing = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({
        error: existing[0].passwordHash
          ? 'An account with this email already exists. Please switch to Sign In.'
          : 'This email is already linked to a Google account. Please use Continue with Google.',
      });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const uid = `local_${crypto.randomUUID()}`;
    const uniqueSuffix = crypto.randomBytes(3).toString('hex');
    const baseUsername = slugify(fullName) || 'member';
    const candidateUsername = `${baseUsername.slice(0, 28)}-${uniqueSuffix}`;
    const personalInvite = `HC-${uniqueSuffix.toUpperCase()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        username: candidateUsername,
        fullName,
        avatarUrl: '',
        anonymousAlias: generateAnonymousAlias(),
        themeColor: 'rose',
        verificationMethod: 'pending',
        verificationStatus: 'pending',
        inviteCode: personalInvite,
        passwordHash,
        onboardingComplete: false,
      })
      .returning();

    await createAndAttachSession(req, res, created.id);
    const payload = await buildUserPayload(created);
    res.status(201).json({ user: payload });
  } catch (error) {
    console.error('Error in POST /api/auth/register:', error);
    res.status(500).json({ error: 'Unable to create your account right now.' });
  }
});

router.post('/login', async (req: AuthRequest, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkAuthRateLimit(`login:${clientIp}`)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }

    await ensureSeededOnce();
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter your email and password.' });
      return;
    }

    const email = normalizeEmail(parsed.data.email);
    const [found] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    if (!found) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    if (!found.passwordHash) {
      res.status(401).json({
        error: 'This account uses Google Sign-In. Please tap Continue with Google.',
      });
      return;
    }

    const valid = await verifyPassword(parsed.data.password, found.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    await createAndAttachSession(req, res, found.id);
    const payload = await buildUserPayload(found);
    res.json({ user: payload });
  } catch (error) {
    console.error('Error in POST /api/auth/login:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/logout', async (req: AuthRequest, res) => {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken);
      await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
    }
  } catch (error) {
    console.error('Error clearing session:', error);
  }
  const isHttps = isHttpsRequest(req.headers, Boolean(req.secure));
  res.setHeader('Set-Cookie', buildClearSessionCookie(isHttps));
  res.json({ ok: true });
});

router.get('/session', optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    await ensureSeededOnce();
    const uid = req.user.uid;
    const email = req.user.email ?? '';
    const displayName = typeof req.user.name === 'string' ? req.user.name : undefined;
    const picture = typeof req.user.picture === 'string' ? req.user.picture : undefined;

    const user = await getOrCreateUser(uid, email, displayName, picture);
    const payload = await buildUserPayload(user);
    res.json({ user: payload });
  } catch (error) {
    console.error('Error in GET /api/auth/session:', error);
    res.status(500).json({ error: 'Unable to check your session right now.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const picture = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;

    const user = await getOrCreateUser(uid, email, displayName, picture);
    const payload = await buildUserPayload(user);
    res.json({ user: payload });
  } catch (error) {
    console.error('Error in GET /api/auth/me:', error);
    res.status(500).json({ error: 'Unable to load your profile right now.' });
  }
});

router.put('/me', requireAuth, uploadImage.single('avatar'), async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const currentUser = await getOrCreateUser(uid, email);

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details provided.' });
      return;
    }

    const data = parsed.data;
    const updates: Partial<typeof users.$inferInsert> = {};

    if (data.fullName !== undefined) updates.fullName = data.fullName;
    if (data.bio !== undefined) updates.bio = data.bio;
    if (data.headline !== undefined) updates.headline = data.headline;
    if (data.location !== undefined) updates.location = data.location;
    if (data.anonymousAlias !== undefined) updates.anonymousAlias = data.anonymousAlias;
    if (data.themeColor !== undefined) updates.themeColor = data.themeColor;

    if (data.onboardingComplete !== undefined) {
      updates.onboardingComplete = data.onboardingComplete === true || data.onboardingComplete === 'true';
    }

    if (data.interests !== undefined) {
      if (Array.isArray(data.interests)) {
        updates.interests = data.interests;
      } else {
        try {
          const parsedArr = JSON.parse(data.interests);
          if (Array.isArray(parsedArr)) {
            updates.interests = parsedArr.map((s) => String(s).trim()).filter(Boolean).slice(0, 12);
          }
        } catch {
          updates.interests = data.interests
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12);
        }
      }
    }

    if (data.skills !== undefined) {
      if (Array.isArray(data.skills)) {
        updates.skills = data.skills;
      } else {
        try {
          const parsedArr = JSON.parse(data.skills);
          if (Array.isArray(parsedArr)) {
            updates.skills = parsedArr.map((s) => String(s).trim()).filter(Boolean).slice(0, 15);
          }
        } catch {
          updates.skills = data.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 15);
        }
      }
    }

    if (data.username !== undefined) {
      const cleanUsername = slugify(data.username);
      if (cleanUsername.length < 2) {
        res.status(400).json({ error: 'Username must contain at least 2 letters or numbers.' });
        return;
      }
      const existingHandle = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.username, cleanUsername)))
        .limit(1);
      if (existingHandle.length > 0 && existingHandle[0].id !== currentUser.id) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      updates.username = cleanUsername;
    }

    if (req.file) {
      const uploadedUrl = await uploadImageAsset(req.file);
      await deleteUploadedAsset(currentUser.avatarUrl);
      updates.avatarUrl = uploadedUrl;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, currentUser.id))
      .returning();

    res.json({ user: sanitizeCurrentUser(updated) });
  } catch (error) {
    console.error('Error in PUT /api/auth/me:', error);
    res.status(500).json({ error: 'Unable to update your profile.' });
  }
});

router.post('/verify', requireAuth, uploadImage.single('proof'), async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const currentUser = await getOrCreateUser(uid, email);

    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please select a verification option and complete the required field.' });
      return;
    }

    const pledgeOk = parsed.data.pledgeAccepted === true || parsed.data.pledgeAccepted === 'true';
    if (!pledgeOk) {
      res.status(400).json({ error: 'Please confirm the women-only community guidelines pledge.' });
      return;
    }

    const { method } = parsed.data;
    const updates: Partial<typeof users.$inferInsert> = {
      verificationMethod: method,
      onboardingComplete: true,
    };

    if (method === 'invite_code') {
      const code = (parsed.data.inviteCode || '').trim().toUpperCase();
      if (!code) {
        res.status(400).json({ error: 'Please enter a sisterhood invite code.' });
        return;
      }
      const isStarterCode = code === 'HERCIRCLE-2026';
      let matchedSponsor = false;
      if (!isStarterCode) {
        const [sponsor] = await db
          .select({ id: users.id, verificationStatus: users.verificationStatus })
          .from(users)
          .where(eq(users.inviteCode, code))
          .limit(1);
        matchedSponsor = Boolean(sponsor && sponsor.id !== currentUser.id && sponsor.verificationStatus === 'verified');
      }
      if (!isStarterCode && !matchedSponsor) {
        res.status(400).json({
          error: 'Invite code not recognized. Ask a verified member for her code or use starter code HERCIRCLE-2026.',
        });
        return;
      }
      updates.verificationStatus = 'verified';
      updates.verificationNote = `Verified via invite code (${code})`;
    } else if (method === 'org_email') {
      const note = (parsed.data.verificationNote || '').trim();
      const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(note);
      const looksLikeUrl = note.startsWith('http://') || note.startsWith('https://');
      if (!note || (!looksLikeEmail && !(looksLikeUrl && isSafeUrl(note)))) {
        res.status(400).json({
          error: 'Enter a valid university/organization email or a public HTTP(S) LinkedIn/portfolio URL.',
        });
        return;
      }
      updates.verificationStatus = 'verified';
      updates.verificationNote = note;
    } else if (method === 'document_review') {
      const note = (parsed.data.verificationNote || '').trim();
      if (!req.file && note.length < 10) {
        res.status(400).json({
          error: 'Upload a student/ID verification photo or include a brief introduction (min 10 characters).',
        });
        return;
      }
      if (req.file) {
        const uploadedUrl = await uploadImageAsset(req.file);
        await deleteUploadedAsset(currentUser.verificationProofUrl);
        updates.verificationProofUrl = uploadedUrl;
      }
      updates.verificationStatus = 'pending';
      updates.verificationNote = note || 'Photo verification submitted for steward review';
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, currentUser.id))
      .returning();

    res.json({ user: sanitizeCurrentUser(updated) });
  } catch (error) {
    console.error('Error in POST /api/auth/verify:', error);
    res.status(500).json({ error: 'Unable to complete verification right now.' });
  }
});

export default router;
