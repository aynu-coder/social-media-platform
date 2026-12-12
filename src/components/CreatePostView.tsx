import React, { useEffect, useState } from 'react';
import { ArrowLeft, Image as ImageIcon, Send, Shield } from 'lucide-react';
import type { CommunityGroup, CurrentUser, FeedPost, PostCardColorId } from '../types';
import { apiFetch } from '../lib/api';
import { POST_CARD_COLORS } from '../lib/themes';
import { Avatar } from './Avatar';

interface CreatePostViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
  onPublished: () => void;
  onBackToFeed: () => void;
}

const POST_TYPE_LABELS: Record<FeedPost['postType'], string> = {
  story: 'Story',
  question: 'Question',
  discussion: 'Discussion',
  advice: 'Advice',
};

export const CreatePostView: React.FC<CreatePostViewProps> = ({
  user,
  onRequireSignIn,
  onPublished,
  onBackToFeed,
}) => {
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [postType, setPostType] = useState<FeedPost['postType']>('story');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [composerGroupId, setComposerGroupId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [cardColor, setCardColor] = useState<PostCardColorId>('default');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/groups')
      .then((res) => (res.ok ? res.json() : { groups: [] }))
      .then((data) => setGroups(data.groups || []))
      .catch(() => {});
  }, []);

  const selectedGroup = groups.find((g) => String(g.id) === composerGroupId) || null;
  const canPostAnonymously = selectedGroup ? selectedGroup.allowAnonymous : postType === 'question';
  const cardTheme = POST_CARD_COLORS.find((c) => c.id === cardColor) || POST_CARD_COLORS[0];

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('postType', postType);
      if (title.trim()) fd.append('title', title.trim());
      fd.append('content', content.trim());
      if (composerGroupId) fd.append('groupId', composerGroupId);
      if (tagsInput.trim()) fd.append('tags', tagsInput.trim());
      fd.append('cardColor', cardColor);
      fd.append('isAnonymous', String(canPostAnonymously && isAnonymous));
      if (imageFile) fd.append('image', imageFile);

      const res = await apiFetch('/api/posts', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not publish post.');
      onPublished();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B5E57] hover:text-[#1E1916] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Feed
        </button>
      </div>

      <div className="bg-white border border-theme rounded-2xl p-6">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916]">
          Write a Post
        </h1>
        <p className="text-sm text-[#6B5E57] mt-1">
          Share a story, question, or advice with your circle.
        </p>
      </div>

      <form
        onSubmit={handlePublish}
        className={`${cardTheme.bgClass} border ${cardTheme.borderClass} rounded-2xl p-6 space-y-5 transition-colors`}
      >
        {error && (
          <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C0] text-xs text-[#B42318]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Avatar
              src={user?.avatarUrl}
              name={user?.fullName || 'Member'}
              isAnonymous={canPostAnonymously && isAnonymous}
            />
            <div>
              <div className="text-sm font-semibold text-[#1E1916]">
                {user
                  ? canPostAnonymously && isAnonymous
                    ? user.anonymousAlias
                    : user.fullName
                  : 'Sign in to publish'}
              </div>
              <div className="text-xs text-[#6B5E57]">
                {canPostAnonymously && isAnonymous ? 'Anonymous mode' : 'Public post'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-theme-muted p-1 rounded-lg">
            {(['story', 'question', 'discussion', 'advice'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setPostType(pt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  postType === pt
                    ? 'bg-white text-[#1E1916] shadow-xs font-semibold'
                    : 'text-[#6B5E57] hover:text-[#1E1916]'
                }`}
              >
                {POST_TYPE_LABELS[pt]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1E1916] mb-1">
            Headline (optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short title for your post"
            className="w-full px-3.5 py-2.5 text-sm bg-theme-canvas border border-theme rounded-xl focus:outline-none focus:border-theme-primary"
          />
          <p className="text-[11px] text-[#6B5E57] mt-1">Helps readers scan topics</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1E1916] mb-1">
            Message *
          </label>
          <textarea
            rows={5}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write what you want to share..."
            className="w-full px-3.5 py-2.5 text-sm bg-theme-canvas border border-theme rounded-xl focus:outline-none focus:border-theme-primary resize-y"
          />
          <p className="text-[11px] text-[#6B5E57] mt-1">Editable anytime after posting</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">
              Group
            </label>
            <select
              value={composerGroupId}
              onChange={(e) => setComposerGroupId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-theme-canvas border border-theme rounded-xl focus:outline-none focus:border-theme-primary"
            >
              <option value="">General Community Feed</option>
              {groups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name} {g.allowAnonymous ? '(Anonymous)' : ''}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#6B5E57] mt-1">Where this post appears</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1916] mb-1">
              Tags
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Founders, Mentorship"
              className="w-full px-3.5 py-2.5 text-sm bg-theme-canvas border border-theme rounded-xl focus:outline-none focus:border-theme-primary"
            />
            <p className="text-[11px] text-[#6B5E57] mt-1">Comma-separated keywords</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1E1916] mb-1.5">
            Card Color
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {POST_CARD_COLORS.map((c) => {
              const active = cardColor === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCardColor(c.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-theme-primary bg-white font-semibold text-[#1E1916]'
                      : 'border-theme bg-white/70 text-[#6B5E57] hover:text-[#1E1916]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: c.swatch }}
                  />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#6B5E57] mt-1">Tints your post card</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-theme">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5E57] hover:text-[#1E1916] cursor-pointer">
                <ImageIcon className="w-4 h-4 text-theme-primary" />
                <span>{imageFile ? imageFile.name : 'Add photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
              <p className="text-[11px] text-[#6B5E57]">Optional · up to 5 MB</p>
            </div>

            {canPostAnonymously && (
              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#2E6F5E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="accent-[#2E6F5E]"
                  />
                  <Shield className="w-3.5 h-3.5" />
                  <span>Post anonymously</span>
                </label>
                <p className="text-[11px] text-[#6B5E57]">Hides your name</p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-theme-primary disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Publishing...' : 'Publish Post'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
