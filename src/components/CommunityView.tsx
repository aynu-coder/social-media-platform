import React, { useEffect, useState } from 'react';
import { PenSquare, Users, X } from 'lucide-react';
import type { CommunityGroup, CurrentUser, FeedPost, PillarTab, PostComment } from '../types';
import { apiFetch } from '../lib/api';
import { PostCard } from './PostCard';
import { StoryTray } from './StoryTray';

interface CommunityViewProps {
  mode: 'community' | 'explore';
  user: CurrentUser | null;
  onRequireSignIn: () => void;
  onViewProfile: (userId: number) => void;
  onOpenCreatePost: () => void;
  onOpenConnections: () => void;
  onNavigateTab: (tab: PillarTab) => void;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  mode,
  user,
  onRequireSignIn,
  onViewProfile,
  onOpenCreatePost,
  onOpenConnections,
  onNavigateTab,
}) => {
  const [feedMode, setFeedMode] = useState<'ranked' | 'following' | 'explore'>(
    mode === 'explore' ? 'explore' : 'ranked'
  );
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<number | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<number, PostComment[]>>({});
  const [commentText, setCommentText] = useState('');
  const [commentAnon, setCommentAnon] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setFeedMode(mode === 'explore' ? 'explore' : 'ranked');
  }, [mode]);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const loadFeed = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('mode', feedMode);
      if (selectedGroupId) params.set('groupId', String(selectedGroupId));
      if (savedOnly) params.set('savedOnly', 'true');

      const [postsRes, groupsRes] = await Promise.all([
        apiFetch(`/api/posts?${params.toString()}`),
        apiFetch('/api/groups'),
      ]);
      if (!postsRes.ok) throw new Error('Could not load feed.');
      const postsJson = await postsRes.json();
      const groupsJson = groupsRes.ok ? await groupsRes.json() : { groups: [] };

      setPosts(postsJson.posts || []);
      setGroups(groupsJson.groups || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [feedMode, selectedGroupId, savedOnly, user?.id]);

  const handleInteract = async (
    postId: number,
    type: 'like' | 'support' | 'celebrate' | 'save' | 'share'
  ) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/posts/${postId}/interact`, {
        method: 'POST',
        body: JSON.stringify({ type }),
      });
      if (!res.ok) return;
      const data = await res.json();

      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            counts: { ...p.counts, ...data.counts },
            viewerState: {
              ...p.viewerState,
              liked: type === 'like' ? data.active : p.viewerState.liked,
              supported: type === 'support' ? data.active : p.viewerState.supported,
              celebrated: type === 'celebrate' ? data.active : p.viewerState.celebrated,
              saved: type === 'save' ? data.active : p.viewerState.saved,
            },
          };
        })
      );

      if (type === 'share') {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(window.location.href).catch(() => {});
        }
        showToastMsg('Link copied');
      } else if (type === 'save') {
        showToastMsg(data.active ? 'Saved' : 'Removed from saved');
      }
    } catch {
      // ignore
    }
  };

  const handleFollowToggle = async (targetUserId: number) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/users/${targetUserId}/follow`, { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          !p.isAnonymous && p.author.id === targetUserId
            ? { ...p, author: { ...p.author, isFollowing: data.isFollowing } }
            : p
        )
      );
      showToastMsg(data.isFollowing ? 'Following' : 'Unfollowed');
      if (feedMode === 'following') loadFeed();
    } catch {
      // ignore
    }
  };

  const handlePostUpdated = (updatedPost: FeedPost) => {
    setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
    showToastMsg('Post updated');
  };

  const handleDeletePost = async (postId: number) => {
    try {
      const res = await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        showToastMsg('Post removed');
      }
    } catch {
      showToastMsg('Unable to delete post.');
    }
  };

  const handleToggleComments = async (postId: number) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    try {
      const res = await apiFetch(`/api/posts/${postId}/comments`);
      if (res.ok) {
        const data = await res.json();
        setCommentsByPost((prev) => ({ ...prev, [postId]: data.comments || [] }));
      }
    } catch {
      // ignore
    }
  };

  const handleAddComment = async (postId: number, e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!commentText.trim()) return;
    try {
      const res = await apiFetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentText.trim(), isAnonymous: commentAnon }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), data.comment],
      }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, counts: { ...p.counts, comments: p.counts.comments + 1 } } : p
        )
      );
      setCommentText('');
      setCommentAnon(false);
    } catch {
      showToastMsg('Could not reply.');
    }
  };

  const handleDeleteComment = async (postId: number, commentId: number) => {
    try {
      const res = await apiFetch(`/api/posts/comments/${commentId}`, { method: 'DELETE' });
      if (res.ok) {
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
        }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, counts: { ...p.counts, comments: Math.max(0, p.counts.comments - 1) } } : p
          )
        );
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      {toast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 bg-[#1E1916] text-[#FAF6F2] px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg"
        >
          {toast}
        </div>
      )}

      <StoryTray
        user={user}
        onOpenCreatePost={onOpenCreatePost}
        onNavigateTab={onNavigateTab}
      />

      {/* Clean Feed Top Toolbar + Quick Links to Write & People pages */}
      <div className="bg-white border border-theme rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 bg-theme-muted p-1 rounded-lg">
            {[
              { id: 'ranked' as const, label: 'For You' },
              { id: 'following' as const, label: 'Following' },
              { id: 'explore' as const, label: 'Explore' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSavedOnly(false);
                  setFeedMode(m.id);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !savedOnly && feedMode === m.id
                    ? 'bg-white text-[#1E1916] shadow-xs'
                    : 'text-[#6B5E57] hover:text-[#1E1916]'
                }`}
              >
                {m.label}
              </button>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  savedOnly
                    ? 'bg-white text-theme-primary shadow-xs'
                    : 'text-[#6B5E57] hover:text-[#1E1916]'
                }`}
              >
                Saved
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenConnections}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-theme bg-theme-canvas hover:bg-theme-muted text-xs font-semibold text-[#1E1916] cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-theme-primary" />
              <span>People</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreatePost}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
            >
              <PenSquare className="w-3.5 h-3.5" />
              <span>Write Post</span>
            </button>
          </div>
        </div>

        {/* Compact Group Filter Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-theme">
          <div className="flex items-center gap-2">
            <label htmlFor="feed-group-filter" className="text-xs font-medium text-[#6B5E57]">
              Circle:
            </label>
            <select
              id="feed-group-filter"
              value={selectedGroupId ?? ''}
              onChange={(e) => setSelectedGroupId(e.target.value ? Number(e.target.value) : null)}
              className="px-2.5 py-1 text-xs bg-theme-canvas border border-theme rounded-lg text-[#1E1916]"
            >
              <option value="">All Topics</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          {selectedGroupId !== null && (
            <button
              type="button"
              onClick={() => setSelectedGroupId(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-theme-primary hover:underline cursor-pointer"
            >
              <span>Reset</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Feed Stream */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-theme rounded-2xl p-6 animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-theme-muted" />
                <div className="space-y-1.5">
                  <div className="w-36 h-3.5 bg-theme-muted rounded" />
                  <div className="w-24 h-3 bg-theme-muted rounded" />
                </div>
              </div>
              <div className="w-3/4 h-4 bg-theme-muted rounded" />
              <div className="w-full h-16 bg-theme-muted rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-white border border-theme rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm text-theme-primary font-medium">{error}</p>
          <button
            type="button"
            onClick={loadFeed}
            className="px-4 py-2 rounded-lg border border-theme text-xs font-semibold hover:bg-theme-muted cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white border border-theme rounded-2xl p-10 text-center space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#1E1916]">No posts here yet</h3>
          <p className="text-sm text-[#6B5E57]">
            {feedMode === 'following'
              ? 'Follow members in People or tap For You.'
              : 'Be the first to share something.'}
          </p>
          <button
            type="button"
            onClick={onOpenCreatePost}
            className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
          >
            Write Post
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              user={user}
              commentsOpen={openCommentsPostId === post.id}
              comments={commentsByPost[post.id] || []}
              commentText={commentText}
              commentAnon={commentAnon}
              onCommentTextChange={setCommentText}
              onCommentAnonChange={setCommentAnon}
              onToggleComments={() => handleToggleComments(post.id)}
              onAddComment={(e) => handleAddComment(post.id, e)}
              onDeleteComment={(cId) => handleDeleteComment(post.id, cId)}
              onInteract={(type) => handleInteract(post.id, type)}
              onFollowAuthor={handleFollowToggle}
              onPostUpdated={handlePostUpdated}
              onDelete={() => handleDeletePost(post.id)}
              onViewProfile={(id) => onViewProfile(id)}
              onRecordDwell={async (ms) => {
                if (!user) return;
                await apiFetch(`/api/posts/${post.id}/interact`, {
                  method: 'POST',
                  body: JSON.stringify({ type: 'dwell', dwellMs: ms }),
                }).catch(() => {});
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
