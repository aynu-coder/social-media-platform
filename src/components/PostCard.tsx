import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  Edit3,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CurrentUser, FeedPost, PostCardColorId, PostComment } from '../types';
import { apiFetch, formatRelativeTime, safeExternalHref } from '../lib/api';
import { POST_CARD_COLORS } from '../lib/themes';
import { Avatar } from './Avatar';

const POST_TYPE_LABELS: Record<FeedPost['postType'], string> = {
  story: 'Story',
  question: 'Question',
  discussion: 'Discussion',
  advice: 'Advice',
};

export interface PostCardProps {
  post: FeedPost;
  user: CurrentUser | null;
  commentsOpen: boolean;
  comments: PostComment[];
  commentText: string;
  commentAnon: boolean;
  onCommentTextChange: (val: string) => void;
  onCommentAnonChange: (val: boolean) => void;
  onToggleComments: () => void;
  onAddComment: (e: React.FormEvent) => void;
  onDeleteComment: (commentId: number) => void;
  onInteract: (type: 'like' | 'support' | 'celebrate' | 'save' | 'share') => void;
  onFollowAuthor: (userId: number) => void;
  onPostUpdated: (updated: FeedPost) => void;
  onDelete: () => void;
  onViewProfile: (userId: number) => void;
  onRecordDwell: (ms: number) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  user,
  commentsOpen,
  comments,
  commentText,
  commentAnon,
  onCommentTextChange,
  onCommentAnonChange,
  onToggleComments,
  onAddComment,
  onDeleteComment,
  onInteract,
  onFollowAuthor,
  onPostUpdated,
  onDelete,
  onViewProfile,
  onRecordDwell,
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const dwellRecordedRef = useRef(false);
  const [imgFailed, setImgFailed] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editPostType, setEditPostType] = useState<FeedPost['postType']>(post.postType);
  const [editTitle, setEditTitle] = useState(post.title || '');
  const [editContent, setEditContent] = useState(post.content);
  const [editTags, setEditTags] = useState(post.tags.join(', '));
  const [editCardColor, setEditCardColor] = useState<PostCardColorId>(post.cardColor || 'default');
  const [editIsAnonymous, setEditIsAnonymous] = useState(post.isAnonymous);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editRemoveImage, setEditRemoveImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const openEditor = () => {
    setEditPostType(post.postType);
    setEditTitle(post.title || '');
    setEditContent(post.content);
    setEditTags(post.tags.join(', '));
    setEditCardColor(post.cardColor || 'default');
    setEditIsAnonymous(post.isAnonymous);
    setEditImageFile(null);
    setEditRemoveImage(false);
    setEditError(null);
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContent.trim()) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const fd = new FormData();
      fd.append('postType', editPostType);
      fd.append('title', editTitle.trim());
      fd.append('content', editContent.trim());
      fd.append('tags', editTags);
      fd.append('cardColor', editCardColor);
      fd.append('isAnonymous', String(editIsAnonymous));
      if (editRemoveImage) fd.append('removeImage', 'true');
      if (editImageFile) fd.append('image', editImageFile);

      const res = await apiFetch(`/api/posts/${post.id}`, {
        method: 'PUT',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not save changes.');
      }
      setImgFailed(false);
      setEditing(false);
      onPostUpdated(data.post);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save edits.');
    } finally {
      setSavingEdit(false);
    }
  };

  useEffect(() => {
    if (!user || dwellRecordedRef.current || !cardRef.current) return;
    let enteredAt: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && !dwellRecordedRef.current) {
          enteredAt = Date.now();
          timer = setTimeout(() => {
            if (!dwellRecordedRef.current && enteredAt) {
              dwellRecordedRef.current = true;
              onRecordDwell(Date.now() - enteredAt);
            }
          }, 3500);
        } else {
          if (timer) clearTimeout(timer);
          enteredAt = null;
        }
      },
      { threshold: 0.6 }
    );

    observer.observe(cardRef.current);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [post.id, user]);

  const safeImg = safeExternalHref(post.imageUrl);
  const activeColorMeta =
    POST_CARD_COLORS.find((c) => c.id === (editing ? editCardColor : post.cardColor)) ||
    POST_CARD_COLORS[0];

  const canEditAnon = post.group ? post.group.allowAnonymous : editPostType === 'question';

  return (
    <article
      ref={cardRef}
      className={`${activeColorMeta.bgClass} border ${activeColorMeta.borderClass} rounded-2xl p-5 sm:p-6 space-y-4 transition-colors`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            disabled={post.isAnonymous || !post.author.id}
            onClick={() => post.author.id && onViewProfile(post.author.id)}
            className="shrink-0 cursor-pointer disabled:cursor-default"
          >
            <Avatar
              src={post.author.avatarUrl}
              name={post.author.fullName}
              isAnonymous={post.isAnonymous}
              hasStoryRing={!post.isAnonymous}
            />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={post.isAnonymous || !post.author.id}
                onClick={() => post.author.id && onViewProfile(post.author.id)}
                className="text-sm font-semibold text-[#1E1916] hover:text-theme-primary truncate cursor-pointer disabled:cursor-default disabled:hover:text-[#1E1916]"
              >
                {post.author.fullName}
              </button>
              {!post.isAnonymous && post.author.verificationStatus === 'verified' && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#2E6F5E] shrink-0" aria-label="Verified member" />
              )}
              {post.isAnonymous ? (
                <span className="text-xs text-[#2E6F5E] font-medium">· Anonymous</span>
              ) : (
                <span className="text-xs text-[#6B5E57]">@{post.author.username}</span>
              )}
            </div>
            <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{POST_TYPE_LABELS[post.postType]}</span>
              {post.group && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{post.group.name}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(post.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#8A7C73]">{post.rankingReason}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!post.isAnonymous && post.author.id && !post.viewerState.isOwner && (
            <button
              type="button"
              onClick={() => onFollowAuthor(post.author.id!)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                post.author.isFollowing
                  ? 'bg-theme-muted text-[#1E1916]'
                  : 'border border-theme bg-white text-theme-primary hover:bg-theme-muted'
              }`}
            >
              {post.author.isFollowing ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Follow</span>
                </>
              )}
            </button>
          )}

          {post.viewerState.isOwner && (
            <>
              <button
                type="button"
                onClick={() => (editing ? setEditing(false) : openEditor())}
                className="p-2 text-[#6B5E57] hover:text-theme-primary rounded-lg hover:bg-theme-muted transition-colors cursor-pointer"
                aria-label="Edit post"
                title="Edit post"
              >
                {editing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="p-2 text-[#6B5E57] hover:text-theme-primary rounded-lg hover:bg-theme-muted transition-colors cursor-pointer"
                aria-label="Delete post"
                title="Delete post"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3 pt-1">
          {editError && <p className="text-xs text-[#B42318] font-medium">{editError}</p>}

          <div className="inline-flex items-center gap-1 bg-theme-muted p-1 rounded-lg">
            {(['story', 'question', 'discussion', 'advice'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setEditPostType(pt)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  editPostType === pt ? 'bg-white text-[#1E1916] font-semibold' : 'text-[#6B5E57]'
                }`}
              >
                {POST_TYPE_LABELS[pt]}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">Title (optional)</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-theme rounded-lg focus:outline-none focus:border-theme-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">Message *</label>
            <textarea
              rows={4}
              required
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-theme rounded-lg focus:outline-none focus:border-theme-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">Tags</label>
            <input
              type="text"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              placeholder="Founders, Mentorship"
              className="w-full px-3 py-2 text-xs bg-white border border-theme rounded-lg focus:outline-none focus:border-theme-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">Card Color</label>
            <div className="flex flex-wrap gap-1.5">
              {POST_CARD_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setEditCardColor(c.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                    editCardColor === c.id
                      ? 'border-theme-primary bg-white font-semibold text-[#1E1916]'
                      : 'border-theme bg-white/70 text-[#6B5E57]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: c.swatch }}
                  />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5E57] hover:text-[#1E1916] cursor-pointer">
              <ImageIcon className="w-4 h-4 text-theme-primary" />
              <span>{editImageFile ? editImageFile.name : 'Replace photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  setEditImageFile(e.target.files?.[0] || null);
                  setEditRemoveImage(false);
                }}
                className="sr-only"
              />
            </label>

            {post.imageUrl && !editImageFile && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#6B5E57] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editRemoveImage}
                  onChange={(e) => setEditRemoveImage(e.target.checked)}
                />
                <span>Remove photo</span>
              </label>
            )}

            {canEditAnon && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E6F5E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsAnonymous}
                  onChange={(e) => setEditIsAnonymous(e.target.checked)}
                  className="accent-[#2E6F5E]"
                />
                <span>Post anonymously</span>
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-1.5 rounded-lg border border-theme bg-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-4 py-1.5 rounded-lg bg-theme-primary text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {savingEdit ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="space-y-2">
            {post.title && (
              <h3 className="font-display text-xl font-semibold text-[#1E1916] leading-snug">
                {post.title}
              </h3>
            )}
            <p className="text-[15px] text-[#1E1916] whitespace-pre-line leading-relaxed">
              {post.content}
            </p>
            {post.tags.length > 0 && (
              <div className="text-xs text-[#6B5E57] pt-1">
                {post.tags.map((t, idx) => (
                  <span key={t}>
                    {idx > 0 && <span className="mx-1.5" aria-hidden="true">·</span>}
                    <span>#{t}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {safeImg && !imgFailed && (
            <div className="rounded-xl overflow-hidden border border-theme bg-theme-muted">
              <img
                src={safeImg}
                alt={post.title || 'Post image'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full max-h-[440px] object-cover"
              />
            </div>
          )}
        </>
      )}

      <div className="pt-3 border-t border-theme flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onInteract('like')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
              post.viewerState.liked
                ? 'bg-theme-muted text-theme-primary font-semibold'
                : 'text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916]'
            }`}
          >
            <Heart className={`w-4 h-4 ${post.viewerState.liked ? 'fill-current' : ''}`} />
            <span className="font-mono-tabular">{post.counts.likes}</span>
          </button>

          <button
            type="button"
            onClick={() => onInteract('support')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
              post.viewerState.supported
                ? 'bg-[#2E6F5E]/12 text-[#2E6F5E] font-semibold'
                : 'text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Support</span>
            <span className="font-mono-tabular">{post.counts.supports}</span>
          </button>

          <button
            type="button"
            onClick={() => onInteract('celebrate')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
              post.viewerState.celebrated
                ? 'bg-theme-muted text-theme-primary font-semibold'
                : 'text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916]'
            }`}
          >
            <Award className="w-4 h-4" />
            <span className="font-mono-tabular">{post.counts.celebrates}</span>
          </button>

          <button
            type="button"
            onClick={onToggleComments}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916] transition-colors min-h-[36px] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="font-mono-tabular">{post.counts.comments}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onInteract('share')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916] transition-colors min-h-[36px] cursor-pointer"
            aria-label="Share post"
          >
            <Share2 className="w-4 h-4" />
            <span className="font-mono-tabular">{post.counts.shares}</span>
          </button>

          <button
            type="button"
            onClick={() => onInteract('save')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
              post.viewerState.saved
                ? 'text-theme-primary font-semibold'
                : 'text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916]'
            }`}
            aria-label="Save post"
          >
            <Bookmark className={`w-4 h-4 ${post.viewerState.saved ? 'fill-current' : ''}`} />
            <span className="font-mono-tabular">{post.counts.saves}</span>
          </button>
        </div>
      </div>

      {commentsOpen && (
        <div className="pt-4 border-t border-theme space-y-3">
          <form onSubmit={onAddComment} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => onCommentTextChange(e.target.value)}
                placeholder={user ? 'Write a reply...' : 'Sign in to reply...'}
                className="flex-1 px-3.5 py-2 text-sm bg-theme-canvas border border-theme rounded-lg focus:outline-none focus:border-theme-primary"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
              >
                Reply
              </button>
            </div>
            {(post.group?.allowAnonymous || post.isAnonymous) && user && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#2E6F5E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={commentAnon}
                  onChange={(e) => onCommentAnonChange(e.target.checked)}
                  className="accent-[#2E6F5E]"
                />
                <span>Reply anonymously as {user.anonymousAlias}</span>
              </label>
            )}
          </form>

          <div className="space-y-2.5">
            {comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5 p-3 rounded-xl bg-theme-canvas">
                <Avatar src={c.author.avatarUrl} name={c.author.fullName} size="sm" isAnonymous={c.isAnonymous} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E1916]">
                      {c.author.fullName}
                      <span className="font-normal text-[#6B5E57] ml-1.5">
                        · {formatRelativeTime(c.createdAt)}
                      </span>
                    </span>
                    {c.isOwner && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(c.id)}
                        className="text-xs text-[#6B5E57] hover:text-theme-primary cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-[#1E1916] mt-0.5">{c.body}</p>
                </div>
              </div>
            ))}
            {comments.length === 0 && (
              <p className="text-xs text-[#6B5E57]">No replies yet.</p>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
