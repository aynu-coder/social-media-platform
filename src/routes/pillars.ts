import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  eventRsvps,
  events,
  helpMatches,
  helpRequests,
  learningJoins,
  learningResources,
  marketplaceListings,
  opportunities,
  savedOpportunities,
  users,
} from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { uploadImage } from '../middleware/upload.ts';
import { isSafeUrl } from '../utils/security.ts';
import { deleteUploadedAsset, uploadImageAsset } from '../services/storage.ts';

const router = Router();

// ---------- 1. OPPORTUNITIES ----------
const opportunitySchema = z.object({
  category: z.enum(['job', 'remote', 'internship', 'scholarship', 'competition', 'volunteer', 'freelance']),
  title: z.string().trim().min(3).max(140),
  organization: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(100),
  compensation: z.string().trim().max(80).default(''),
  deadline: z.string().trim().max(60).default(''),
  applyUrl: z.string().trim().min(4).max(400).refine(isSafeUrl, 'Apply link must be a valid HTTP(S) URL.'),
  description: z.string().trim().min(10).max(2000),
});

router.get('/opportunities', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    const savedMap = new Map<number, string>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const saved = await db.select().from(savedOpportunities).where(eq(savedOpportunities.userId, viewerId));
      for (const s of saved) savedMap.set(s.opportunityId, s.status);
    }

    const rows = await db
      .select({ opp: opportunities, author: users })
      .from(opportunities)
      .innerJoin(users, eq(opportunities.authorId, users.id))
      .orderBy(desc(opportunities.createdAt));

    res.json({
      opportunities: rows.map(({ opp, author }) => ({
        ...opp,
        authorName: author.fullName,
        authorUsername: author.username,
        viewerStatus: savedMap.get(opp.id) ?? null,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/pillars/opportunities:', error);
    res.status(500).json({ error: 'Unable to load opportunities.' });
  }
});

router.post('/opportunities', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const parsed = opportunitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid opportunity details.' });
      return;
    }

    const [created] = await db
      .insert(opportunities)
      .values({ ...parsed.data, authorId: me.id })
      .returning();

    res.status(201).json({
      opportunity: {
        ...created,
        authorName: me.fullName,
        authorUsername: me.username,
        viewerStatus: null,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/opportunities:', error);
    res.status(500).json({ error: 'Unable to publish opportunity.' });
  }
});

router.post('/opportunities/:id/save', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const oppId = Number(req.params.id);
    const statusParam = req.body?.status === 'applied' ? 'applied' : req.body?.status === 'remove' ? 'remove' : 'saved';

    if (!Number.isInteger(oppId) || oppId <= 0) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetOpp] = await db.select({ id: opportunities.id }).from(opportunities).where(eq(opportunities.id, oppId)).limit(1);
    if (!targetOpp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(savedOpportunities)
      .where(and(eq(savedOpportunities.userId, me.id), eq(savedOpportunities.opportunityId, oppId)))
      .limit(1);

    if (statusParam === 'remove' || (existing.length > 0 && existing[0].status === statusParam && statusParam === 'saved')) {
      if (existing.length > 0) {
        await db.delete(savedOpportunities).where(eq(savedOpportunities.id, existing[0].id));
      }
      res.json({ viewerStatus: null });
      return;
    }

    await db
      .insert(savedOpportunities)
      .values({ userId: me.id, opportunityId: oppId, status: statusParam })
      .onConflictDoUpdate({
        target: [savedOpportunities.userId, savedOpportunities.opportunityId],
        set: { status: statusParam, updatedAt: new Date() },
      });

    res.json({ viewerStatus: statusParam });
  } catch (error) {
    console.error('Error in POST /api/pillars/opportunities/:id/save:', error);
    res.status(500).json({ error: 'Unable to update opportunity status.' });
  }
});

// ---------- 2. HELP EACH OTHER ----------
const helpSchema = z.object({
  kind: z.enum(['need_help', 'can_help', 'seek_mentor', 'teach_skill']),
  topic: z.string().trim().min(2).max(80),
  title: z.string().trim().min(4).max(140),
  details: z.string().trim().min(10).max(2000),
  availability: z.string().trim().max(80).default('Flexible'),
});

const helpRespondSchema = z.object({
  message: z.string().trim().min(5).max(1000),
});

router.get('/help', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
    }

    const [requestsRows, matchesRows] = await Promise.all([
      db
        .select({ req: helpRequests, author: users })
        .from(helpRequests)
        .innerJoin(users, eq(helpRequests.authorId, users.id))
        .orderBy(desc(helpRequests.createdAt)),
      db
        .select({ match: helpMatches, responder: users })
        .from(helpMatches)
        .innerJoin(users, eq(helpMatches.responderId, users.id))
        .orderBy(desc(helpMatches.createdAt)),
    ]);

    const matchesByReq = new Map<
      number,
      Array<{ id: number; responderName: string; responderUsername: string; responderAvatar: string; message: string; status: string; createdAt: Date }>
    >();

    for (const { match, responder } of matchesRows) {
      if (!matchesByReq.has(match.requestId)) matchesByReq.set(match.requestId, []);
      matchesByReq.get(match.requestId)!.push({
        id: match.id,
        responderName: responder.fullName,
        responderUsername: responder.username,
        responderAvatar: responder.avatarUrl,
        message: match.message,
        status: match.status,
        createdAt: match.createdAt,
      });
    }

    res.json({
      helpRequests: requestsRows.map(({ req: r, author }) => ({
        ...r,
        author: {
          id: author.id,
          fullName: author.fullName,
          username: author.username,
          avatarUrl: author.avatarUrl,
          headline: author.headline,
        },
        isOwner: viewerId === r.authorId,
        matches: matchesByReq.get(r.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/pillars/help:', error);
    res.status(500).json({ error: 'Unable to load help exchange.' });
  }
});

router.post('/help', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const parsed = helpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all fields for your help or mentorship post.' });
      return;
    }

    const [created] = await db
      .insert(helpRequests)
      .values({ ...parsed.data, authorId: me.id })
      .returning();

    res.status(201).json({
      helpRequest: {
        ...created,
        author: {
          id: me.id,
          fullName: me.fullName,
          username: me.username,
          avatarUrl: me.avatarUrl,
          headline: me.headline,
        },
        isOwner: true,
        matches: [],
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/help:', error);
    res.status(500).json({ error: 'Unable to publish help exchange post.' });
  }
});

router.post('/help/:id/respond', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const parsed = helpRespondSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please write a short introduction message (min 5 characters).' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [target] = await db.select().from(helpRequests).where(eq(helpRequests.id, requestId)).limit(1);
    if (!target) {
      res.status(404).json({ error: 'Help request not found.' });
      return;
    }

    const [match] = await db
      .insert(helpMatches)
      .values({
        requestId,
        responderId: me.id,
        message: parsed.data.message,
        status: 'pending',
      })
      .returning();

    await db.update(helpRequests).set({ status: 'matched' }).where(eq(helpRequests.id, requestId));

    res.status(201).json({
      match: {
        id: match.id,
        responderName: me.fullName,
        responderUsername: me.username,
        responderAvatar: me.avatarUrl,
        message: match.message,
        status: match.status,
        createdAt: match.createdAt,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/help/:id/respond:', error);
    res.status(500).json({ error: 'Unable to send help connection.' });
  }
});

router.patch('/help/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const requestId = Number(req.params.id);
    const nextStatus = req.body?.status;
    if (!Number.isInteger(requestId) || !['open', 'matched', 'resolved'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status update.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [existing] = await db.select().from(helpRequests).where(eq(helpRequests.id, requestId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Help request not found.' });
      return;
    }
    if (existing.authorId !== me.id) {
      res.status(403).json({ error: 'Only the author can update status.' });
      return;
    }

    await db.update(helpRequests).set({ status: nextStatus }).where(eq(helpRequests.id, requestId));
    res.json({ status: nextStatus });
  } catch (error) {
    console.error('Error in PATCH /api/pillars/help/:id/status:', error);
    res.status(500).json({ error: 'Unable to update status.' });
  }
});

// ---------- 3. MARKETPLACE ----------
const marketplaceSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  offeringType: z.enum(['product', 'service', 'collaboration']),
  priceRange: z.string().trim().min(1).max(60),
  location: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  contactLink: z.string().trim().min(4).max(300).refine(isSafeUrl, 'Contact link must be a valid HTTP(S) URL.'),
});

router.get('/marketplace', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
    }

    const rows = await db
      .select({ listing: marketplaceListings, owner: users })
      .from(marketplaceListings)
      .innerJoin(users, eq(marketplaceListings.ownerId, users.id))
      .orderBy(desc(marketplaceListings.createdAt));

    res.json({
      listings: rows.map(({ listing, owner }) => ({
        ...listing,
        owner: {
          id: owner.id,
          fullName: owner.fullName,
          username: owner.username,
          avatarUrl: owner.avatarUrl,
        },
        isOwner: viewerId === listing.ownerId,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/pillars/marketplace:', error);
    res.status(500).json({ error: 'Unable to load marketplace listings.' });
  }
});

router.post('/marketplace', requireAuth, uploadImage.single('image'), async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const parsed = marketplaceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid marketplace listing.' });
      return;
    }

    const imageUrl = req.file ? await uploadImageAsset(req.file) : null;
    const [created] = await db
      .insert(marketplaceListings)
      .values({ ...parsed.data, ownerId: me.id, imageUrl })
      .returning();

    res.status(201).json({
      listing: {
        ...created,
        owner: {
          id: me.id,
          fullName: me.fullName,
          username: me.username,
          avatarUrl: me.avatarUrl,
        },
        isOwner: true,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/marketplace:', error);
    res.status(500).json({ error: 'Unable to publish marketplace listing.' });
  }
});

router.delete('/marketplace/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const listingId = Number(req.params.id);
    if (!Number.isInteger(listingId) || listingId <= 0) {
      res.status(400).json({ error: 'Invalid listing ID.' });
      return;
    }
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [existing] = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.id, listingId))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (existing.ownerId !== me.id) {
      res.status(403).json({ error: 'Only the business owner can delete this listing.' });
      return;
    }

    await deleteUploadedAsset(existing.imageUrl);
    await db.delete(marketplaceListings).where(eq(marketplaceListings.id, listingId));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error in DELETE /api/pillars/marketplace/:id:', error);
    res.status(500).json({ error: 'Unable to delete listing.' });
  }
});

// ---------- 4. LEARNING & DEVELOPMENT ----------
const learningSchema = z.object({
  category: z.enum([
    'free_resource',
    'study_group',
    'tech_community',
    'cv_interview',
    'skill_session',
    'mentorship_program',
  ]),
  title: z.string().trim().min(3).max(140),
  level: z.string().trim().max(50).default('All Levels'),
  format: z.string().trim().max(60).default('Self-Paced'),
  linkUrl: z.string().trim().max(400).refine(isSafeUrl, 'Resource link must be a valid HTTP(S) URL.').default(''),
  schedule: z.string().trim().max(80).default(''),
  description: z.string().trim().min(10).max(2000),
});

router.get('/learning', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    const joinedSet = new Set<number>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const joins = await db.select().from(learningJoins).where(eq(learningJoins.userId, viewerId));
      for (const j of joins) joinedSet.add(j.resourceId);
    }

    const [rows, allJoins] = await Promise.all([
      db
        .select({ resource: learningResources, author: users })
        .from(learningResources)
        .innerJoin(users, eq(learningResources.authorId, users.id))
        .orderBy(desc(learningResources.createdAt)),
      db.select().from(learningJoins),
    ]);

    const joinCounts = new Map<number, number>();
    for (const j of allJoins) {
      joinCounts.set(j.resourceId, (joinCounts.get(j.resourceId) ?? 0) + 1);
    }

    res.json({
      resources: rows.map(({ resource, author }) => ({
        ...resource,
        authorName: author.fullName,
        authorUsername: author.username,
        participantsCount: joinCounts.get(resource.id) ?? 0,
        hasJoined: joinedSet.has(resource.id),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/pillars/learning:', error);
    res.status(500).json({ error: 'Unable to load learning resources.' });
  }
});

router.post('/learning', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const parsed = learningSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid learning resource.' });
      return;
    }

    const [created] = await db
      .insert(learningResources)
      .values({ ...parsed.data, authorId: me.id })
      .returning();

    res.status(201).json({
      resource: {
        ...created,
        authorName: me.fullName,
        authorUsername: me.username,
        participantsCount: 1,
        hasJoined: true,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/learning:', error);
    res.status(500).json({ error: 'Unable to share learning resource.' });
  }
});

router.post('/learning/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const resourceId = Number(req.params.id);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      res.status(400).json({ error: 'Invalid resource ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetResource] = await db
      .select({ id: learningResources.id })
      .from(learningResources)
      .where(eq(learningResources.id, resourceId))
      .limit(1);
    if (!targetResource) {
      res.status(404).json({ error: 'Learning resource not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(learningJoins)
      .where(and(eq(learningJoins.resourceId, resourceId), eq(learningJoins.userId, me.id)))
      .limit(1);

    let hasJoined: boolean;
    if (existing.length > 0) {
      await db.delete(learningJoins).where(eq(learningJoins.id, existing[0].id));
      hasJoined = false;
    } else {
      await db.insert(learningJoins).values({ resourceId, userId: me.id });
      hasJoined = true;
    }
    res.json({ hasJoined });
  } catch (error) {
    console.error('Error in POST /api/pillars/learning/:id/join:', error);
    res.status(500).json({ error: 'Unable to update learning group membership.' });
  }
});

// ---------- 5. EVENTS & CONNECTIONS ----------
const eventSchema = z.object({
  eventType: z.enum(['workshop', 'women_led', 'university', 'networking', 'group_learning']),
  title: z.string().trim().min(3).max(140),
  hostOrg: z.string().trim().min(2).max(100),
  startsAt: z.string().trim().min(3).max(80),
  isOnline: z.boolean().default(true),
  locationOrLink: z.string().trim().min(3).max(300),
  capacity: z.number().int().min(5).max(5000).default(60),
  description: z.string().trim().min(10).max(2000),
});

router.get('/events', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    let viewerId: number | null = null;
    const rsvpSet = new Set<number>();

    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
      const rsvps = await db.select().from(eventRsvps).where(eq(eventRsvps.userId, viewerId));
      for (const r of rsvps) rsvpSet.add(r.eventId);
    }

    const [rows, allRsvps] = await Promise.all([
      db
        .select({ event: events, host: users })
        .from(events)
        .innerJoin(users, eq(events.hostId, users.id))
        .orderBy(desc(events.createdAt)),
      db.select().from(eventRsvps),
    ]);

    const rsvpCounts = new Map<number, number>();
    for (const r of allRsvps) {
      rsvpCounts.set(r.eventId, (rsvpCounts.get(r.eventId) ?? 0) + 1);
    }

    res.json({
      events: rows.map(({ event, host }) => ({
        ...event,
        hostName: host.fullName,
        hostUsername: host.username,
        rsvpCount: rsvpCounts.get(event.id) ?? 0,
        hasRsvped: rsvpSet.has(event.id),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/pillars/events:', error);
    res.status(500).json({ error: 'Unable to load events.' });
  }
});

router.post('/events', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all event details.' });
      return;
    }
    if (parsed.data.isOnline && !isSafeUrl(parsed.data.locationOrLink)) {
      res.status(400).json({ error: 'Online event link must be a valid HTTP(S) URL.' });
      return;
    }

    const [created] = await db
      .insert(events)
      .values({ ...parsed.data, hostId: me.id })
      .returning();

    res.status(201).json({
      event: {
        ...created,
        hostName: me.fullName,
        hostUsername: me.username,
        rsvpCount: 1,
        hasRsvped: true,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/pillars/events:', error);
    res.status(500).json({ error: 'Unable to create event.' });
  }
});

router.post('/events/:id/rsvp', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetEvent] = await db.select({ id: events.id }).from(events).where(eq(events.id, eventId)).limit(1);
    if (!targetEvent) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(eventRsvps)
      .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.userId, me.id)))
      .limit(1);

    let hasRsvped: boolean;
    if (existing.length > 0) {
      await db.delete(eventRsvps).where(eq(eventRsvps.id, existing[0].id));
      hasRsvped = false;
    } else {
      await db.insert(eventRsvps).values({ eventId, userId: me.id });
      hasRsvped = true;
    }
    res.json({ hasRsvped });
  } catch (error) {
    console.error('Error in POST /api/pillars/events/:id/rsvp:', error);
    res.status(500).json({ error: 'Unable to update RSVP.' });
  }
});

export default router;
