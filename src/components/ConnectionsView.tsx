import React, { useEffect, useState } from 'react';
import { Plus, Search, ShieldCheck, UserCheck, UserPlus, Users, X } from 'lucide-react';
import type { CommunityGroup, CurrentUser, PublicUser } from '../types';
import { apiFetch } from '../lib/api';
import { Avatar } from './Avatar';

interface ConnectionsViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
  onViewProfile: (userId: number) => void;
}

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  user,
  onRequireSignIn,
  onViewProfile,
}) => {
  const [suggestedUsers, setSuggestedUsers] = useState<PublicUser[]>([]);
  const [searchResults, setSearchResults] = useState<PublicUser[] | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupCategory, setGroupCategory] = useState('Tech & Engineering');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupAllowAnon, setGroupAllowAnon] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [usersRes, groupsRes] = await Promise.all([
          apiFetch('/api/users/suggested'),
          apiFetch('/api/groups'),
        ]);
        if (usersRes.ok) {
          const d = await usersRes.json();
          setSuggestedUsers(d.users || []);
        }
        if (groupsRes.ok) {
          const g = await groupsRes.json();
          setGroups(g.groups || []);
        }
      } catch {
        // ignore transient errors
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.id]);

  useEffect(() => {
    const q = memberSearch.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/users/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.users || []);
        }
      } catch {
        // ignore
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [memberSearch]);

  const handleFollowToggle = async (targetUserId: number) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/users/${targetUserId}/follow`, { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setSuggestedUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, isFollowing: data.isFollowing } : u))
      );
      setSearchResults((prev) =>
        prev
          ? prev.map((u) => (u.id === targetUserId ? { ...u, isFollowing: data.isFollowing } : u))
          : null
      );
      showToast(data.isFollowing ? 'Following member' : 'Unfollowed');
    } catch {
      // ignore
    }
  };

  const handleJoinGroup = async (groupId: number) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/groups/${groupId}/join`, { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? {
                ...g,
                isMember: data.isMember,
                membersCount: g.membersCount + (data.isMember ? 1 : -1),
              }
            : g
        )
      );
      showToast(data.isMember ? 'Joined group' : 'Left group');
    } catch {
      // ignore
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch('/api/groups', {
        method: 'POST',
        body: JSON.stringify({
          name: groupName,
          category: groupCategory,
          description: groupDesc,
          allowAnonymous: groupAllowAnon,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGroups((prev) => [data.group, ...prev]);
      setShowGroupModal(false);
      setGroupName('');
      setGroupDesc('');
      setGroupAllowAnon(false);
      showToast('Group created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create group.');
    }
  };

  const membersList = searchResults !== null ? searchResults : suggestedUsers;

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 bg-[#1E1916] text-[#FAF6F2] px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg"
        >
          {toast}
        </div>
      )}

      <div className="bg-white border border-theme rounded-2xl p-6">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916]">
          People & Topic Groups
        </h1>
        <p className="text-sm text-[#6B5E57] mt-1">
          Find women to follow and join circles around your interests.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* People to Follow */}
        <section className="lg:col-span-6 bg-white border border-theme rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#1E1916]">
              {searchResults !== null ? 'Search Results' : 'People to Follow'}
            </h2>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#6B5E57] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search by name, @handle, or skill..."
              className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-theme-canvas border border-theme rounded-xl focus:outline-none focus:border-theme-primary"
            />
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-theme-muted animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[#E6DDD5]">
              {membersList.map((member) => (
                <div
                  key={member.id}
                  className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onViewProfile(member.id)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar src={member.avatarUrl} name={member.fullName} size="md" hasStoryRing />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1E1916] truncate hover:text-theme-primary flex items-center gap-1">
                        <span className="truncate">{member.fullName}</span>
                        {member.verificationStatus === 'verified' && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#2E6F5E] shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-[#6B5E57] truncate">
                        {member.headline || `@${member.username}`}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFollowToggle(member.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      member.isFollowing
                        ? 'bg-theme-muted text-[#1E1916]'
                        : 'bg-theme-primary text-white'
                    }`}
                  >
                    {member.isFollowing ? (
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
                </div>
              ))}
              {membersList.length === 0 && (
                <p className="py-4 text-xs text-[#6B5E57]">No matching members.</p>
              )}
            </div>
          )}
        </section>

        {/* Topic Groups */}
        <section className="lg:col-span-6 bg-white border border-theme rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1E1916]">
                Topic Groups
              </h2>
              <p className="text-xs text-[#6B5E57]">Support spaces allow anonymous posts</p>
            </div>
            <button
              type="button"
              onClick={() => (user ? setShowGroupModal(true) : onRequireSignIn())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-theme text-xs font-semibold text-[#1E1916] hover:bg-theme-muted cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-theme-primary" />
              <span>New Group</span>
            </button>
          </div>

          <div className="space-y-3">
            {groups.map((grp) => (
              <div
                key={grp.id}
                className="p-4 rounded-xl border border-theme bg-theme-canvas/60 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-[#1E1916] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-theme-primary shrink-0" />
                    <span className="truncate">{grp.name}</span>
                  </div>
                  <p className="text-xs text-[#6B5E57] line-clamp-2">{grp.description}</p>
                  <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5">
                    <span>{grp.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{grp.membersCount} members</span>
                    {grp.allowAnonymous && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#2E6F5E] font-medium">Anonymous mode</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleJoinGroup(grp.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    grp.isMember
                      ? 'bg-theme-muted text-[#1E1916]'
                      : 'bg-theme-primary text-white'
                  }`}
                >
                  {grp.isMember ? 'Joined' : 'Join'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateGroup}
            className="w-full max-w-md bg-white border border-theme rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">New Topic Group</h3>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="p-2 text-[#6B5E57] hover:text-[#1E1916] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1E1916] mb-1">Group Name *</label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Women in AI"
                  className="w-full px-3.5 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1916] mb-1">Category *</label>
                <input
                  type="text"
                  required
                  value={groupCategory}
                  onChange={(e) => setGroupCategory(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1916] mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="What is this group about?"
                  className="w-full px-3.5 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#2E6F5E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={groupAllowAnon}
                  onChange={(e) => setGroupAllowAnon(e.target.checked)}
                  className="accent-[#2E6F5E]"
                />
                <span>Allow anonymous posts</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="px-4 py-2 rounded-lg border border-theme text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
