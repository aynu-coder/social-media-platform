export interface RankablePost {
  id: number;
  authorId: number;
  groupId: number | null;
  groupCategory: string | null;
  tags: string[];
  createdAt: Date;
  likesCount: number;
  supportsCount: number;
  celebratesCount: number;
  savesCount: number;
  sharesCount: number;
  dwellCount: number;
  commentsCount: number;
}

export interface ViewerRankingContext {
  viewerId: number | null;
  viewerInterests: string[];
  followingIds: Set<number>;
  mutualFollowIds: Set<number>;
  commentedAuthorIds: Set<number>;
  interactedTags: Map<string, number>;
  joinedGroupIds: Set<number>;
}

export interface RankedResult {
  postId: number;
  score: number;
  reason: string;
}

/**
 * Instagram-inspired multi-signal feed ranking:
 * 1. Relationship & Closeness (~35 pts): follow, mutual follow, past interactions, shared groups
 * 2. Interest & Topic Affinity (~25 pts): viewer declared interests + learned tag engagement
 * 3. Engagement Velocity (~25 pts): Save (5x) > Share (4x) > Comment (3x) > Dwell (2x) > Reaction (1x)
 * 4. Recency Decay (~15 pts): smooth exponential decay (36h half-life)
 * 5. Creator Diversity Penalty: prevents a single creator from clustering back-to-back
 */
export function rankFeedPosts(
  posts: RankablePost[],
  ctx: ViewerRankingContext,
  mode: 'ranked' | 'following' | 'explore'
): RankedResult[] {
  if (mode === 'following' && ctx.viewerId !== null) {
    const followingPosts = posts.filter(
      (p) => p.authorId === ctx.viewerId || ctx.followingIds.has(p.authorId)
    );
    return followingPosts
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((p) => ({
        postId: p.id,
        score: 100,
        reason: p.authorId === ctx.viewerId ? 'Your post' : 'From someone you follow',
      }));
  }

  const nowMs = Date.now();
  const viewerInterestSet = new Set(ctx.viewerInterests.map((i) => i.toLowerCase()));

  const baseScored = posts.map((post) => {
    const ageHours = Math.max(0.25, (nowMs - post.createdAt.getTime()) / (1000 * 60 * 60));

    // 1. Relationship signal (0..35)
    let relationshipScore = 0;
    if (ctx.viewerId !== null) {
      if (post.authorId === ctx.viewerId) relationshipScore += 16;
      if (ctx.followingIds.has(post.authorId)) relationshipScore += 14;
      if (ctx.mutualFollowIds.has(post.authorId)) relationshipScore += 10;
      if (ctx.commentedAuthorIds.has(post.authorId)) relationshipScore += 7;
      if (post.groupId !== null && ctx.joinedGroupIds.has(post.groupId)) relationshipScore += 6;
    }
    relationshipScore = Math.min(35, relationshipScore);

    // 2. Interest & topical affinity (0..25)
    let interestScore = 0;
    const postTopics = [
      ...post.tags.map((t) => t.toLowerCase()),
      ...(post.groupCategory ? [post.groupCategory.toLowerCase()] : []),
    ];
    for (const topic of postTopics) {
      if (viewerInterestSet.has(topic)) interestScore += 9;
      const pastWeight = ctx.interactedTags.get(topic) ?? 0;
      interestScore += Math.min(8, pastWeight * 2.5);
    }
    interestScore = Math.min(25, interestScore);

    // 3. Weighted engagement velocity (0..25)
    const weightedEngagement =
      post.savesCount * 5 +
      post.sharesCount * 4 +
      post.commentsCount * 3 +
      post.dwellCount * 2 +
      (post.likesCount + post.supportsCount + post.celebratesCount);

    const velocity = weightedEngagement / Math.pow(ageHours + 2, 0.75);
    const engagementScore = Math.min(25, Math.log1p(velocity) * 7.5);

    // 4. Recency baseline (0..15)
    const recencyScore = 15 * Math.exp(-ageHours / 36);

    // Explore emphasizes discovery outside existing follows
    let total =
      mode === 'explore'
        ? engagementScore * 1.4 + interestScore * 1.2 + recencyScore * 0.8 + (ctx.followingIds.has(post.authorId) ? 0 : 8)
        : relationshipScore + interestScore + engagementScore + recencyScore;

    let reason = 'Popular in the community';
    if (ctx.mutualFollowIds.has(post.authorId)) {
      reason = 'Close connection';
    } else if (ctx.followingIds.has(post.authorId)) {
      reason = 'From someone you follow';
    } else if (interestScore >= 9) {
      reason = 'Matches your interests';
    } else if (post.savesCount >= 2 || weightedEngagement >= 12) {
      reason = 'High saves & discussion';
    }

    return {
      post,
      baseScore: total,
      reason,
    };
  });

  // Sort initially by baseScore desc
  baseScored.sort((a, b) => b.baseScore - a.baseScore);

  // 5. Creator diversity pass (greedy re-ranking so one creator doesn't dominate consecutive slots)
  const remaining = [...baseScored];
  const finalRanked: RankedResult[] = [];
  const authorCounts = new Map<number, number>();

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;

    const lookahead = Math.min(remaining.length, 10);
    for (let i = 0; i < lookahead; i++) {
      const candidate = remaining[i];
      const priorCount = authorCounts.get(candidate.post.authorId) ?? 0;
      const diversityPenalty = priorCount * 10;
      const adjusted = candidate.baseScore - diversityPenalty;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    const [chosen] = remaining.splice(bestIdx, 1);
    authorCounts.set(chosen.post.authorId, (authorCounts.get(chosen.post.authorId) ?? 0) + 1);
    finalRanked.push({
      postId: chosen.post.id,
      score: Math.round(bestAdjusted * 10) / 10,
      reason: chosen.reason,
    });
  }

  return finalRanked;
}
