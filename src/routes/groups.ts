import { Router } from 'express';
import { z } from 'zod';
import { and, count, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { groupMembers, groups } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { slugify } from '../utils/security.ts';

const router = Router();

const createGroupSchema = z.object({
  name: z.string().trim().min(3).max(80),
  category: z.string().trim().min(2).max(50),
  description: z.string().trim().min(10).max(400),
  allowAnonymous: z.boolean().optional(),
});

router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    let joinedSet = new Set<number>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const joined = await db.select().from(groupMembers).where(eq(groupMembers.userId, viewerId));
      joinedSet = new Set(joined.map((j) => j.groupId));
    }

    const allGroups = await db.select().from(groups).orderBy(desc(groups.createdAt));
    const memberCounts = await db
      .select({ groupId: groupMembers.groupId, total: count() })
      .from(groupMembers)
      .groupBy(groupMembers.groupId);

    const countMap = new Map<number, number>(memberCounts.map((m) => [m.groupId, Number(m.total)]));

    res.json({
      groups: allGroups.map((g) => ({
        ...g,
        membersCount: countMap.get(g.id) ?? 0,
        isMember: joinedSet.has(g.id),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/groups:', error);
    res.status(500).json({ error: 'Unable to load community groups.' });
  }
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');

    const parsed = createGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid group name, category, and description.' });
      return;
    }

    const baseSlug = slugify(parsed.data.name) || 'community-group';
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

    const [created] = await db
      .insert(groups)
      .values({
        slug,
        name: parsed.data.name,
        category: parsed.data.category,
        description: parsed.data.description,
        allowAnonymous: Boolean(parsed.data.allowAnonymous),
        creatorId: me.id,
      })
      .returning();

    await db.insert(groupMembers).values({ groupId: created.id, userId: me.id });

    res.status(201).json({
      group: {
        ...created,
        membersCount: 1,
        isMember: true,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/groups:', error);
    res.status(500).json({ error: 'Unable to create group.' });
  }
});

router.post('/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const groupId = Number(req.params.id);
    if (!Number.isInteger(groupId) || groupId <= 0) {
      res.status(400).json({ error: 'Invalid group ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetGroup] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
    if (!targetGroup) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, me.id)))
      .limit(1);

    let isMember: boolean;
    if (existing.length > 0) {
      await db.delete(groupMembers).where(eq(groupMembers.id, existing[0].id));
      isMember = false;
    } else {
      await db.insert(groupMembers).values({ groupId, userId: me.id });
      isMember = true;
    }

    res.json({ isMember });
  } catch (error) {
    console.error('Error in POST /api/groups/:id/join:', error);
    res.status(500).json({ error: 'Unable to update group membership.' });
  }
});

export default router;
