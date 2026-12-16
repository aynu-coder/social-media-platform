import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  comments,
  follows,
  groupMembers,
  groups,
  postInteractions,
  posts,
  users,
} from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { ensureSeededOnce } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { uploadImage } from '../middleware/upload.ts';
import { rankFeedPosts, type RankablePost, type ViewerRankingContext } from '../services/ranking.ts';
import { deleteUploadedAsset, uploadImageAsset } from '../services/storage.ts';

const router = Router();

const createPostSchema = z.object({
  postType: z.enum(['story', 'question', 'discussion', 'advice']).default('story'),
  title: z.string().trim().max(140).optional(),
  content: z.string().trim().min(2).max(4000),
  groupId: z.union([z.number(), z.string()]).optional(),
  tags: z.union([z.array(z.string().trim().max(32)).max(6), z.string()]).optional(),
  cardColor: z.enum(['default', 'blush', 'sage', 'sand', 'lavender']).default('default'),
  isAnonymous: z.union([z.boolean(), z.string()]).optional(),
});

const editPostSchema = z.object({
  postType: z.enum(['story', 'question', 'discussion', 'advice']).optional(),
  title: z.string().trim().max(140).optional(),
  content: z.string().trim().min(2).max(4000),
  tags: z.union([z.array(z.string().trim().max(32)).max(6), z.string()]).optional(),
  cardColor: z.enum(['default', 'blush', 'sage', 'sand', 'lavender']).optional(),
  isAnonymous: z.union([z.boolean(), z.string()]).optional(),
  removeImage: z.union([z.boolean(), z.string()]).optional(),
});

const interactSchema = z.object({
  type: z.enum(['like', 'support', 'celebrate', 'save', 'share', 'dwell']),
  dwellMs: z.number().int().min(0).max(600000).optional(),
});

const commentSchema = z.object({
  body: z.string().trim().min(1).max(1500),
  isAnonymous: z.boolean().optional(),
});

function serializePost(
  post: typeof posts.$inferSelect,
  author: typeof users.$inferSelect,
  group: typeof groups.$inferSelect | null,
  counts: {
    likes: number;
    supports: number;
    celebrates: number;
    saves: number;
    shares: number;
    comments: number;
  },
  viewerState: {
    liked: boolean;
    supported: boolean;
    celebrated: boolean;
    saved: boolean;
    isOwner: boolean;
    isFollowingAuthor?: boolean;
  },
  rankingMeta?: { score: number; reason: string }
) {
  // Anonymous privacy barrier: strip real author ID, username, and avatar completely
  const authorPayload = post.isAnonymous
    ? {
        id: null,
        username: 'anonymous',
        fullName: author.anonymousAlias || 'Anonymous Member',
        avatarUrl: '',
        headline: 'Verified Member · Anonymous Support Mode',
        verificationStatus: author.verificationStatus,
        isFollowing: false,
      }
    : {
        id: author.id,
        username: author.username,
        fullName: author.fullName,
        avatarUrl: author.avatarUrl,
        headline: author.headline,
        verificationStatus: author.verificationStatus,
        isFollowing: Boolean(viewerState.isFollowingAuthor),
      };

  return {
    id: post.id,
    postType: post.postType,
    title: post.title,
    content: post.content,
    imageUrl: post.imageUrl,
    tags: post.tags,
    cardColor: post.cardColor || 'default',
    isAnonymous: post.isAnonymous,
    createdAt: post.createdAt,
    group: group
      ? {
          id: group.id,
          name: group.name,
          category: group.category,
          allowAnonymous: group.allowAnonymous,
        }
      : null,
    author: authorPayload,
    counts,
    viewerState: {
      liked: viewerState.liked,
      supported: viewerState.supported,
      celebrated: viewerState.celebrated,
      saved: viewerState.saved,
      isOwner: viewerState.isOwner,
    },
    rankingReason: rankingMeta?.reason ?? 'Community update',
    rankingScore: rankingMeta?.score ?? 0,
  };
}

router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'ranked';
    const mode: 'ranked' | 'following' | 'explore' =
      modeParam === 'following' || modeParam === 'explore' ? modeParam : 'ranked';
    const groupFilter = req.query.groupId ? Number(req.query.groupId) : null;
    const savedOnly = req.query.savedOnly === 'true';

    let viewer: typeof users.$inferSelect | null = null;
    if (req.user) {
      viewer = await getOrCreateUser(req.user.uid, req.user.email ?? '');
    }

    const [allPosts, allUsers, allGroups, allInteractions, allComments] = await Promise.all([
      db.select().from(posts).orderBy(desc(posts.createdAt)),
      db.select().from(users),
      db.select().from(groups),
      db.select().from(postInteractions),
      db.select().from(comments),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const groupMap = new Map(allGroups.map((g) => [g.id, g]));

    // Aggregate counts per post
    const countsMap = new Map<
      number,
      { likes: number; supports: number; celebrates: number; saves: number; shares: number; dwell: number; comments: number }
    >();
    const viewerReactions = new Map<number, Set<string>>();

    for (const p of allPosts) {
      countsMap.set(p.id, { likes: 0, supports: 0, celebrates: 0, saves: 0, shares: 0, dwell: 0, comments: 0 });
    }

    for (const inter of allInteractions) {
      const c = countsMap.get(inter.postId);
      if (!c) continue;
      if (inter.type === 'like') c.likes += 1;
      else if (inter.type === 'support') c.supports += 1;
      else if (inter.type === 'celebrate') c.celebrates += 1;
      else if (inter.type === 'save') c.saves += 1;
      else if (inter.type === 'share') c.shares += 1;
      else if (inter.type === 'dwell') c.dwell += 1;

      if (viewer && inter.userId === viewer.id) {
        if (!viewerReactions.has(inter.postId)) viewerReactions.set(inter.postId, new Set());
        viewerReactions.get(inter.postId)!.add(inter.type);
      }
    }

    for (const cmt of allComments) {
      const c = countsMap.get(cmt.postId);
      if (c) c.comments += 1;
    }

    // Build Instagram-style viewer ranking context
    const ctx: ViewerRankingContext = {
      viewerId: viewer ? viewer.id : null,
      viewerInterests: viewer ? viewer.interests : [],
      followingIds: new Set<number>(),
      mutualFollowIds: new Set<number>(),
      commentedAuthorIds: new Set<number>(),
      interactedTags: new Map<string, number>(),
      joinedGroupIds: new Set<number>(),
    };

    if (viewer) {
      const [viewerFollows, reverseFollows, viewerGroups] = await Promise.all([
        db.select().from(follows).where(eq(follows.followerId, viewer.id)),
        db.select().from(follows).where(eq(follows.followingId, viewer.id)),
        db.select().from(groupMembers).where(eq(groupMembers.userId, viewer.id)),
      ]);

      const followerOfViewerSet = new Set(reverseFollows.map((f) => f.followerId));
      for (const f of viewerFollows) {
        ctx.followingIds.add(f.followingId);
        if (followerOfViewerSet.has(f.followingId)) {
          ctx.mutualFollowIds.add(f.followingId);
        }
      }
      for (const gm of viewerGroups) {
        ctx.joinedGroupIds.add(gm.groupId);
      }

      const postMap = new Map(allPosts.map((p) => [p.id, p]));
      for (const cmt of allComments) {
        if (cmt.authorId === viewer.id) {
          const p = postMap.get(cmt.postId);
          if (p) ctx.commentedAuthorIds.add(p.authorId);
        }
      }

      for (const inter of allInteractions) {
        if (inter.userId === viewer.id) {
          const p = postMap.get(inter.postId);
          if (p) {
            for (const tag of p.tags) {
              const key = tag.toLowerCase();
              ctx.interactedTags.set(key, (ctx.interactedTags.get(key) ?? 0) + 1);
            }
          }
        }
      }
    }

    let filteredPosts = allPosts;
    if (groupFilter && Number.isInteger(groupFilter)) {
      filteredPosts = filteredPosts.filter((p) => p.groupId === groupFilter);
    }
    if (savedOnly && viewer) {
      filteredPosts = filteredPosts.filter((p) => viewerReactions.get(p.id)?.has('save'));
    }

    const rankable: RankablePost[] = filteredPosts.map((p) => {
      const c = countsMap.get(p.id)!;
      const g = p.groupId ? groupMap.get(p.groupId) : null;
      return {
        id: p.id,
        authorId: p.authorId,
        groupId: p.groupId,
        groupCategory: g ? g.category : null,
        tags: p.tags,
        createdAt: new Date(p.createdAt),
        likesCount: c.likes,
        supportsCount: c.supports,
        celebratesCount: c.celebrates,
        savesCount: c.saves,
        sharesCount: c.shares,
        dwellCount: c.dwell,
        commentsCount: c.comments,
      };
    });

    const ranked = rankFeedPosts(rankable, ctx, mode);
    const postById = new Map(filteredPosts.map((p) => [p.id, p]));

    const serialized = ranked
      .map((r) => {
        const post = postById.get(r.postId);
        if (!post) return null;
        const author = userMap.get(post.authorId);
        if (!author) return null;
        const group = post.groupId ? groupMap.get(post.groupId) ?? null : null;
        const c = countsMap.get(post.id)!;
        const vSet = viewerReactions.get(post.id) ?? new Set<string>();
        return serializePost(
          post,
          author,
          group,
          {
            likes: c.likes,
            supports: c.supports,
            celebrates: c.celebrates,
            saves: c.saves,
            shares: c.shares,
            comments: c.comments,
          },
          {
            liked: vSet.has('like'),
            supported: vSet.has('support'),
            celebrated: vSet.has('celebrate'),
            saved: vSet.has('save'),
            isOwner: viewer ? post.authorId === viewer.id : false,
            isFollowingAuthor: viewer ? ctx.followingIds.has(author.id) : false,
          },
          { score: r.score, reason: r.reason }
        );
      })
      .filter(Boolean);

    res.json({ posts: serialized });
  } catch (error) {
    console.error('Error in GET /api/posts:', error);
    res.status(500).json({ error: 'Unable to load community feed.' });
  }
});

router.post('/', requireAuth, uploadImage.single('image'), async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');

    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please write a post message before publishing.' });
      return;
    }

    const data = parsed.data;
    let groupId: number | null = null;
    let selectedGroup: typeof groups.$inferSelect | null = null;

    if (data.groupId !== undefined && data.groupId !== '' && data.groupId !== null) {
      const numericGroupId = Number(data.groupId);
      if (Number.isInteger(numericGroupId) && numericGroupId > 0) {
        const [grp] = await db.select().from(groups).where(eq(groups.id, numericGroupId)).limit(1);
        if (!grp) {
          res.status(404).json({ error: 'Selected community group does not exist.' });
          return;
        }
        groupId = grp.id;
        selectedGroup = grp;
      }
    }

    const wantsAnon = data.isAnonymous === true || data.isAnonymous === 'true';
    // Enforce anonymous posting only in support-enabled groups (or general support questions)
    const isAnonymous = wantsAnon && (selectedGroup ? selectedGroup.allowAnonymous : data.postType === 'question');

    let tags: string[] = [];
    if (Array.isArray(data.tags)) {
      tags = data.tags;
    } else if (typeof data.tags === 'string' && data.tags.trim()) {
      try {
        const parsedTags = JSON.parse(data.tags);
        if (Array.isArray(parsedTags)) tags = parsedTags.map((t) => String(t).trim()).filter(Boolean);
      } catch {
        tags = data.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6);
      }
    }

    const imageUrl = req.file ? await uploadImageAsset(req.file) : null;

    const [created] = await db
      .insert(posts)
      .values({
        authorId: me.id,
        groupId,
        postType: data.postType,
        title: data.title || null,
        content: data.content,
        imageUrl,
        tags,
        cardColor: data.cardColor || 'default',
        isAnonymous,
      })
      .returning();

    res.status(201).json({
      post: serializePost(
        created,
        me,
        selectedGroup,
        { likes: 0, supports: 0, celebrates: 0, saves: 0, shares: 0, comments: 0 },
        { liked: false, supported: false, celebrated: false, saved: false, isOwner: true, isFollowingAuthor: false },
        { score: 100, reason: 'Just published' }
      ),
    });
  } catch (error) {
    console.error('Error in POST /api/posts:', error);
    res.status(500).json({ error: 'Unable to publish post.' });
  }
});

router.put('/:id', requireAuth, uploadImage.single('image'), async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [existing] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (existing.authorId !== me.id) {
      res.status(403).json({ error: 'You can only edit your own posts.' });
      return;
    }

    const parsed = editPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide valid content when editing your post.' });
      return;
    }

    const data = parsed.data;
    const updates: Partial<typeof posts.$inferInsert> = {
      content: data.content,
    };

    if (data.postType !== undefined) updates.postType = data.postType;
    if (data.title !== undefined) updates.title = data.title || null;
    if (data.cardColor !== undefined) updates.cardColor = data.cardColor;

    let selectedGroup: typeof groups.$inferSelect | null = null;
    if (existing.groupId) {
      const [grp] = await db.select().from(groups).where(eq(groups.id, existing.groupId)).limit(1);
      selectedGroup = grp ?? null;
    }

    if (data.isAnonymous !== undefined) {
      const wantsAnon = data.isAnonymous === true || data.isAnonymous === 'true';
      const effectiveType = data.postType ?? existing.postType;
      updates.isAnonymous = wantsAnon && (selectedGroup ? selectedGroup.allowAnonymous : effectiveType === 'question');
    }

    if (data.tags !== undefined) {
      if (Array.isArray(data.tags)) {
        updates.tags = data.tags;
      } else if (typeof data.tags === 'string') {
        updates.tags = data.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6);
      }
    }

    const shouldRemoveImage = data.removeImage === true || data.removeImage === 'true';
    if (req.file) {
      const uploadedUrl = await uploadImageAsset(req.file);
      await deleteUploadedAsset(existing.imageUrl);
      updates.imageUrl = uploadedUrl;
    } else if (shouldRemoveImage && existing.imageUrl) {
      await deleteUploadedAsset(existing.imageUrl);
      updates.imageUrl = null;
    }

    const [updated] = await db
      .update(posts)
      .set(updates)
      .where(eq(posts.id, postId))
      .returning();

    const [postInters, postComments] = await Promise.all([
      db.select().from(postInteractions).where(eq(postInteractions.postId, postId)),
      db.select().from(comments).where(eq(comments.postId, postId)),
    ]);

    const vSet = new Set(postInters.filter((i) => i.userId === me.id).map((i) => i.type));

    res.json({
      post: serializePost(
        updated,
        me,
        selectedGroup,
        {
          likes: postInters.filter((i) => i.type === 'like').length,
          supports: postInters.filter((i) => i.type === 'support').length,
          celebrates: postInters.filter((i) => i.type === 'celebrate').length,
          saves: postInters.filter((i) => i.type === 'save').length,
          shares: postInters.filter((i) => i.type === 'share').length,
          comments: postComments.length,
        },
        {
          liked: vSet.has('like'),
          supported: vSet.has('support'),
          celebrated: vSet.has('celebrate'),
          saved: vSet.has('save'),
          isOwner: true,
          isFollowingAuthor: false,
        }
      ),
    });
  } catch (error) {
    console.error('Error in PUT /api/posts/:id:', error);
    res.status(500).json({ error: 'Unable to update post.' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [existing] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (existing.authorId !== me.id) {
      res.status(403).json({ error: 'You can only delete your own posts.' });
      return;
    }

    await deleteUploadedAsset(existing.imageUrl);
    await db.delete(posts).where(eq(posts.id, postId));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error in DELETE /api/posts/:id:', error);
    res.status(500).json({ error: 'Unable to delete post.' });
  }
});

router.post('/:id/interact', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }

    const parsed = interactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid interaction type.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetPost] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!targetPost) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }

    const { type, dwellMs } = parsed.data;
    let active = true;

    if (type === 'like' || type === 'support' || type === 'celebrate' || type === 'save') {
      const existing = await db
        .select()
        .from(postInteractions)
        .where(
          and(
            eq(postInteractions.postId, postId),
            eq(postInteractions.userId, me.id),
            eq(postInteractions.type, type)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db.delete(postInteractions).where(eq(postInteractions.id, existing[0].id));
        active = false;
      } else {
        await db.insert(postInteractions).values({ postId, userId: me.id, type, dwellMs: 0 });
      }
    } else {
      await db.insert(postInteractions).values({
        postId,
        userId: me.id,
        type,
        dwellMs: dwellMs ?? 0,
      });
    }

    const updatedRows = await db
      .select()
      .from(postInteractions)
      .where(and(eq(postInteractions.postId, postId), inArray(postInteractions.type, ['like', 'support', 'celebrate', 'save', 'share'])));

    const counts = {
      likes: updatedRows.filter((r) => r.type === 'like').length,
      supports: updatedRows.filter((r) => r.type === 'support').length,
      celebrates: updatedRows.filter((r) => r.type === 'celebrate').length,
      saves: updatedRows.filter((r) => r.type === 'save').length,
      shares: updatedRows.filter((r) => r.type === 'share').length,
    };

    res.json({ active, counts });
  } catch (error) {
    console.error('Error in POST /api/posts/:id/interact:', error);
    res.status(500).json({ error: 'Unable to record interaction.' });
  }
});

router.get('/:id/comments', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }

    let viewerId: number | null = null;
    if (req.user) {
      const me = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      viewerId = me.id;
    }

    const rows = await db
      .select({
        comment: comments,
        author: users,
      })
      .from(comments)
      .innerJoin(users, eq(comments.authorId, users.id))
      .where(eq(comments.postId, postId))
      .orderBy(asc(comments.createdAt));

    res.json({
      comments: rows.map(({ comment, author }) => ({
        id: comment.id,
        postId: comment.postId,
        body: comment.body,
        isAnonymous: comment.isAnonymous,
        createdAt: comment.createdAt,
        isOwner: viewerId === comment.authorId,
        author: comment.isAnonymous
          ? {
              id: null,
              username: 'anonymous',
              fullName: author.anonymousAlias || 'Anonymous Member',
              avatarUrl: '',
            }
          : {
              id: author.id,
              username: author.username,
              fullName: author.fullName,
              avatarUrl: author.avatarUrl,
            },
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/posts/:id/comments:', error);
    res.status(500).json({ error: 'Unable to load comments.' });
  }
});

router.post('/:id/comments', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }

    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please write a comment before submitting.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [targetPost] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!targetPost) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }

    const [created] = await db
      .insert(comments)
      .values({
        postId,
        authorId: me.id,
        body: parsed.data.body,
        isAnonymous: Boolean(parsed.data.isAnonymous),
      })
      .returning();

    res.status(201).json({
      comment: {
        id: created.id,
        postId: created.postId,
        body: created.body,
        isAnonymous: created.isAnonymous,
        createdAt: created.createdAt,
        isOwner: true,
        author: created.isAnonymous
          ? {
              id: null,
              username: 'anonymous',
              fullName: me.anonymousAlias || 'Anonymous Member',
              avatarUrl: '',
            }
          : {
              id: me.id,
              username: me.username,
              fullName: me.fullName,
              avatarUrl: me.avatarUrl,
            },
      },
    });
  } catch (error) {
    console.error('Error in POST /api/posts/:id/comments:', error);
    res.status(500).json({ error: 'Unable to add comment.' });
  }
});

router.delete('/comments/:commentId', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeededOnce();
    const commentId = Number(req.params.commentId);
    if (!Number.isInteger(commentId) || commentId <= 0) {
      res.status(400).json({ error: 'Invalid comment ID.' });
      return;
    }

    const me = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const [existing] = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    if (existing.authorId !== me.id) {
      res.status(403).json({ error: 'You can only delete your own comments.' });
      return;
    }

    await db.delete(comments).where(eq(comments.id, commentId));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error in DELETE /api/posts/comments/:commentId:', error);
    res.status(500).json({ error: 'Unable to delete comment.' });
  }
});

export default router;
