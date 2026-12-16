import { Router } from 'express';
import { z } from 'zod';
import { and, count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { follows, groupMembers, users } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { uploadImage } from '../middleware/upload.ts';
import { isSafeUrl, slugify } from '../utils/security.ts';
import { deleteUploadedAsset, uploadImageAsset } from '../services/storage.ts';

const router = Router();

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
  const { verificationProofUrl, ...safeUser } = u;
  return {
    ...safeUser,
    hasVerificationProof: Boolean(verificationProofUrl),
  };
}

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const picture = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;

    const user = await getOrCreateUser(uid, email, displayName, picture);

    const [[followersRow], [followingRow], joinedGroups] = await Promise.all([
      db.select({ value: count() }).from(follows).where(eq(follows.followingId, user.id)),
      db.select({ value: count() }).from(follows).where(eq(follows.followerId, user.id)),
      db.select({ groupId: groupMembers.groupId }).from(groupMembers).where(eq(groupMembers.userId, user.id)),
    ]);

    res.json({
      user: {
        ...sanitizeCurrentUser(user),
        followersCount: Number(followersRow?.value ?? 0),
        followingCount: Number(followingRow?.value ?? 0),
        joinedGroupIds: joinedGroups.map((g) => g.groupId),
      },
    });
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
