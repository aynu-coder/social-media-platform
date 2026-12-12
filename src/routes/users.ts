import { Router } from 'express';
import { and, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { follows, posts, users } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function toPublicUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    headline: u.headline,
    location: u.location,
    interests: u.interests,
    skills: u.skills,
    verificationStatus: u.verificationStatus,
    createdAt: u.createdAt,
  };
}

router.get('/suggested', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    let followingSet = new Set<number>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const rows = await db.select().from(follows).where(eq(follows.followerId, me.id));
      followingSet = new Set(rows.map((r) => r.followingId));
    }

    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt)).limit(20);
    const filtered = allUsers
      .filter((u) => u.id !== viewerId && !followingSet.has(u.id))
      .slice(0, 6)
      .map((u) => ({
        ...toPublicUser(u),
        isFollowing: false,
      }));

    res.json({ users: filtered });
  } catch (error) {
    console.error('Error in GET /api/users/suggested:', error);
    res.status(500).json({ error: 'Unable to load suggested members.' });
  }
});

router.get('/search', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';

    let viewerId: number | null = null;
    let followingSet = new Set<number>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const rows = await db.select().from(follows).where(eq(follows.followerId, me.id));
      followingSet = new Set(rows.map((r) => r.followingId));
    }

    const pattern = `%${q}%`;
    const matched = q
      ? await db
          .select()
          .from(users)
          .where(
            or(
              ilike(users.fullName, pattern),
              ilike(users.username, pattern),
              ilike(users.headline, pattern),
              ilike(users.bio, pattern)
            )
          )
          .limit(30)
      : await db.select().from(users).orderBy(desc(users.createdAt)).limit(20);

    res.json({
      users: matched
        .filter((u) => u.id !== viewerId)
        .map((u) => ({
          ...toPublicUser(u),
          isFollowing: followingSet.has(u.id),
        })),
    });
  } catch (error) {
    console.error('Error in GET /api/users/search:', error);
    res.status(500).json({ error: 'Unable to search members.' });
  }
});

router.get('/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid member ID.' });
      return;
    }

    const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
    if (!target) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }

    let isFollowing = false;
    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      const existing = await db
        .select()
        .from(follows)
        .where(and(eq(follows.followerId, me.id), eq(follows.followingId, targetId)))
        .limit(1);
      isFollowing = existing.length > 0;
    }

    // Privacy guard: NEVER include anonymous posts on a public user profile
    const [[followersRow], [followingRow], publicPosts] = await Promise.all([
      db.select({ value: count() }).from(follows).where(eq(follows.followingId, targetId)),
      db.select({ value: count() }).from(follows).where(eq(follows.followerId, targetId)),
      db
        .select()
        .from(posts)
        .where(and(eq(posts.authorId, targetId), eq(posts.isAnonymous, false)))
        .orderBy(desc(posts.createdAt)),
    ]);

    res.json({
      user: {
        ...toPublicUser(target),
        followersCount: Number(followersRow?.value ?? 0),
        followingCount: Number(followingRow?.value ?? 0),
        isFollowing,
      },
      posts: publicPosts,
    });
  } catch (error) {
    console.error('Error in GET /api/users/:id:', error);
    res.status(500).json({ error: 'Unable to load member profile.' });
  }
});

router.post('/:id/follow', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid member ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    if (me.id === targetId) {
      res.status(400).json({ error: 'You cannot follow yourself.' });
      return;
    }

    const [target] = await db
      .select()
      .from(users)
      .where(and(ne(users.id, me.id), eq(users.id, targetId)))
      .limit(1);
    if (!target) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(follows)
      .where(and(eq(follows.followerId, me.id), eq(follows.followingId, targetId)))
      .limit(1);

    let isFollowing: boolean;
    if (existing.length > 0) {
      await db.delete(follows).where(eq(follows.id, existing[0].id));
      isFollowing = false;
    } else {
      await db.insert(follows).values({ followerId: me.id, followingId: targetId });
      isFollowing = true;
    }

    res.json({ isFollowing });
  } catch (error) {
    console.error('Error in POST /api/users/:id/follow:', error);
    res.status(500).json({ error: 'Unable to update follow status.' });
  }
});

export default router;
