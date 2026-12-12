import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  MapPin,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { CurrentUser, PublicUser } from '../types';
import { apiFetch, formatRelativeTime, safeExternalHref } from '../lib/api';
import { Avatar } from './Avatar';

interface ProfilePostSummary {
  id: number;
  postType: string;
  title: string | null;
  content: string;
  imageUrl: string | null;
  tags: string[];
  createdAt: string;
}

interface ProfileViewProps {
  targetUserId: number | null;
  currentUser: CurrentUser | null;
  onRequireSignIn: () => void;
  onOpenSettings: () => void;
  onBackToFeed: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  targetUserId,
  currentUser,
  onRequireSignIn,
  onOpenSettings,
  onBackToFeed,
}) => {
  const effectiveId = targetUserId ?? currentUser?.id ?? null;
  const isOwnProfile = Boolean(currentUser && effectiveId === currentUser.id);

  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<ProfilePostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const loadProfile = async (userId: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/users/${userId}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to load profile.');
      }
      const data = await res.json();
      setProfile(data.user);
      setPosts(data.posts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (effectiveId) {
      void loadProfile(effectiveId);
    } else {
      setLoading(false);
    }
  }, [effectiveId]);

  const handleToggleFollow = async () => {
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    if (!profile) return;
    try {
      const res = await apiFetch(`/api/users/${profile.id}/follow`, {
        method: 'POST',
      });
      if (!res.ok) return;
      const data = await res.json();
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: data.isFollowing,
              followersCount: Math.max(
                0,
                (prev.followersCount ?? 0) + (data.isFollowing ? 1 : -1)
              ),
            }
          : null
      );
    } catch {
      // ignore
    }
  };

  const handleCopyInviteCode = () => {
    if (!currentUser?.inviteCode || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(currentUser.inviteCode)
      .then(() => {
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 2000);
      })
      .catch(() => {});
  };

  if (!effectiveId) {
    return (
      <div className="bg-white border border-theme rounded-2xl p-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#1E1916]">Member Profile</h2>
        <p className="text-sm text-[#6B5E57] mt-2 max-w-md mx-auto">
          Sign in to view your profile and follow members.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="mt-5 px-5 py-2.5 rounded-lg bg-theme-primary text-white text-sm font-semibold cursor-pointer"
        >
          Register / Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white border border-theme rounded-2xl p-8 animate-pulse space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-theme-muted" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-48 bg-theme-muted rounded" />
            <div className="h-4 w-32 bg-theme-muted rounded" />
          </div>
        </div>
        <div className="h-16 bg-theme-muted rounded-xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white border border-theme rounded-2xl p-8 text-center">
        <p className="text-sm text-[#B42318]">{error || 'Member not found.'}</p>
        <button
          type="button"
          onClick={onBackToFeed}
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-theme-primary cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Feed
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B5E57] hover:text-[#1E1916] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Feed
        </button>
      </div>

      <section className="bg-white border border-theme rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <Avatar src={profile.avatarUrl} name={profile.fullName} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916]">
                  {profile.fullName}
                </h1>
                {profile.verificationStatus === 'verified' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2E6F5E]">
                    <ShieldCheck className="w-4 h-4" />
                    Verified
                  </span>
                ) : (
                  <span className="text-xs font-medium text-[#6B5E57]">
                    · Pending check
                  </span>
                )}
              </div>
              <p className="text-sm text-[#6B5E57] mt-0.5">
                @{profile.username}
                {profile.headline ? ` · ${profile.headline}` : ''}
              </p>
              {profile.location && (
                <p className="inline-flex items-center gap-1.5 text-xs text-[#6B5E57] mt-1.5">
                  <MapPin className="w-3.5 h-3.5 text-theme-primary" />
                  {profile.location}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-theme bg-theme-canvas hover:bg-theme-muted text-sm font-semibold text-[#1E1916] transition-colors cursor-pointer min-h-[40px]"
              >
                <Settings className="w-4 h-4 text-theme-primary" />
                Edit in Settings
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
                  profile.isFollowing
                    ? 'border border-theme bg-theme-muted text-[#1E1916]'
                    : 'bg-theme-primary text-white'
                }`}
              >
                {profile.isFollowing ? (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Following
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Follow
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {profile.bio && (
          <p className="mt-5 text-[15px] text-[#1E1916] leading-relaxed max-w-2xl">
            {profile.bio}
          </p>
        )}

        <div className="mt-5 pt-5 border-t border-theme flex flex-wrap items-center gap-6 text-sm text-[#6B5E57]">
          <span>
            <strong className="font-mono-tabular text-[#1E1916]">
              {profile.followersCount ?? 0}
            </strong>{' '}
            Followers
          </span>
          <span>
            <strong className="font-mono-tabular text-[#1E1916]">
              {profile.followingCount ?? 0}
            </strong>{' '}
            Following
          </span>
          <span>
            <strong className="font-mono-tabular text-[#1E1916]">{posts.length}</strong> Posts
          </span>
        </div>

        {(profile.interests.length > 0 || profile.skills.length > 0) && (
          <div className="mt-5 pt-5 border-t border-theme grid sm:grid-cols-2 gap-4">
            {profile.interests.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5E57] mb-2">
                  Interests
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.interests.map((interest) => (
                    <span
                      key={interest}
                      className="px-2.5 py-1 rounded-md bg-theme-canvas border border-theme text-xs font-medium text-[#1E1916]"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {profile.skills.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5E57] mb-2">
                  Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md bg-[#2E6F5E]/8 border border-[#2E6F5E]/20 text-xs font-medium text-[#2E6F5E]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {isOwnProfile && (
          <div className="mt-5 grid sm:grid-cols-2 gap-3">
            {currentUser?.anonymousAlias && (
              <div className="p-3.5 rounded-xl bg-theme-canvas border border-theme flex items-start gap-3">
                <Shield className="w-4 h-4 text-[#2E6F5E] mt-0.5 shrink-0" />
                <div className="text-xs text-[#6B5E57]">
                  <span className="font-semibold text-[#1E1916]">
                    Alias: {currentUser.anonymousAlias}
                  </span>
                  <p className="mt-0.5">Used for anonymous support posts</p>
                </div>
              </div>
            )}

            {currentUser?.inviteCode && (
              <div className="p-3.5 rounded-xl bg-theme-canvas border border-theme flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <KeyRound className="w-4 h-4 text-theme-primary mt-0.5 shrink-0" />
                  <div className="text-xs text-[#6B5E57]">
                    <span className="font-semibold text-[#1E1916]">
                      Invite Code:{' '}
                      <code className="font-mono-tabular bg-white px-1.5 py-0.5 rounded border border-theme">
                        {currentUser.inviteCode}
                      </code>
                    </span>
                    <p className="mt-0.5">Share with friends</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-theme bg-white text-xs font-semibold text-[#1E1916] hover:bg-theme-muted shrink-0 cursor-pointer"
                >
                  {copiedInvite ? <Check className="w-3.5 h-3.5 text-[#2E6F5E]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedInvite ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#1E1916]">
          Public Posts
        </h2>
        {posts.length === 0 ? (
          <div className="bg-white border border-theme rounded-2xl p-6 text-sm text-[#6B5E57]">
            No public posts yet.
          </div>
        ) : (
          posts.map((post) => {
            const safeImg = safeExternalHref(post.imageUrl);
            return (
              <article
                key={post.id}
                className="bg-white border border-theme rounded-2xl p-5 space-y-3"
              >
                <div className="text-xs text-[#6B5E57] capitalize">
                  {post.postType} · {formatRelativeTime(post.createdAt)}
                </div>
                {post.title && (
                  <h3 className="font-display text-lg font-semibold text-[#1E1916]">
                    {post.title}
                  </h3>
                )}
                <p className="text-[15px] text-[#1E1916] whitespace-pre-line leading-relaxed">
                  {post.content}
                </p>
                {safeImg && (
                  <img
                    src={safeImg}
                    alt={post.title || 'Post image'}
                    className="w-full max-h-80 object-cover rounded-xl border border-theme"
                  />
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};
