import React, { useEffect, useState } from 'react';
import { CheckCircle2, HandHeart, MessageSquarePlus, Plus, X } from 'lucide-react';
import type { CurrentUser, HelpRequestItem } from '../types';
import { apiFetch, formatRelativeTime } from '../lib/api';
import { Avatar } from './Avatar';

interface HelpExchangeViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
  onViewProfile: (userId: number) => void;
}

const KIND_LABELS: Record<HelpRequestItem['kind'], string> = {
  need_help: 'I need help with something',
  can_help: 'I can help someone with something',
  seek_mentor: 'I am looking for a mentor',
  teach_skill: 'I can teach a particular skill',
};

const KIND_SHORT: Record<HelpRequestItem['kind'], string> = {
  need_help: 'Need Help',
  can_help: 'Can Help',
  seek_mentor: 'Seeking Mentor',
  teach_skill: 'Teaching Skill',
};

export const HelpExchangeView: React.FC<HelpExchangeViewProps> = ({
  user,
  onRequireSignIn,
  onViewProfile,
}) => {
  const [items, setItems] = useState<HelpRequestItem[]>([]);
  const [filter, setFilter] = useState<'all' | HelpRequestItem['kind']>('all');
  const [loading, setLoading] = useState(true);
  const [activeRespondId, setActiveRespondId] = useState<number | null>(null);
  const [respondMessage, setRespondMessage] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [kind, setKind] = useState<HelpRequestItem['kind']>('need_help');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [availability, setAvailability] = useState('Flexible');

  const loadHelp = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pillars/help');
      if (res.ok) {
        const data = await res.json();
        setItems(data.helpRequests || []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHelp();
  }, [user?.id]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch('/api/pillars/help', {
        method: 'POST',
        body: JSON.stringify({ kind, topic, title, details, availability }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) => [data.helpRequest, ...prev]);
        setShowCreateModal(false);
        setTopic('');
        setTitle('');
        setDetails('');
      }
    } catch {
      // ignore transient network errors
    }
  };

  const handleRespond = async (requestId: number, e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!respondMessage.trim()) return;
    try {
      const res = await apiFetch(`/api/pillars/help/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ message: respondMessage.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
          prev.map((it) =>
            it.id === requestId
              ? { ...it, status: 'matched', matches: [data.match, ...it.matches] }
              : it
          )
        );
        setRespondMessage('');
        setActiveRespondId(null);
      }
    } catch {
      // ignore transient network errors
    }
  };

  const handleToggleStatus = async (item: HelpRequestItem) => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved';
    try {
      const res = await apiFetch(`/api/pillars/help/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, status: nextStatus } : it)));
      }
    } catch {
      // ignore transient network errors
    }
  };

  const filtered = items.filter((it) => (filter === 'all' ? true : it.kind === filter));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-theme rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2E6F5E]">Help Each Other — A place to give and receive</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916] mt-1">
            Peer Help, Skill Teaching & Mentorship Matching
          </h1>
          <p className="text-sm text-[#6B5E57] mt-1">
            Publish what you need or what you can teach—our exchange connects seekers directly with mentors and peers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowCreateModal(true) : onRequireSignIn())}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-theme-primary text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Post Request or Offer</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-theme rounded-2xl p-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            filter === 'all' ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
          }`}
        >
          All Exchanges
        </button>
        {(Object.keys(KIND_SHORT) as Array<HelpRequestItem['kind']>).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filter === k ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
            }`}
          >
            {KIND_SHORT[k]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-theme rounded-2xl p-6 h-40 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article key={item.id} className="bg-white border border-theme rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onViewProfile(item.author.id)}
                    className="cursor-pointer"
                  >
                    <Avatar src={item.author.avatarUrl} name={item.author.fullName} />
                  </button>
                  <div>
                    <button
                      type="button"
                      onClick={() => onViewProfile(item.author.id)}
                      className="text-sm font-semibold text-[#1E1916] hover:text-theme-primary cursor-pointer"
                    >
                      {item.author.fullName}
                    </button>
                    <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-theme-primary">{KIND_LABELS[item.kind]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.availability}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(item.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-xs font-semibold">
                  {item.status === 'resolved' ? (
                    <span className="inline-flex items-center gap-1 text-[#2E6F5E]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Resolved</span>
                    </span>
                  ) : item.status === 'matched' ? (
                    <span className="text-[#2E6F5E]">Matched ({item.matches.length})</span>
                  ) : (
                    <span className="text-[#6B5E57]">Open for connections</span>
                  )}
                </div>
              </div>

              <div>
                <h2 className="font-display text-xl font-semibold text-[#1E1916]">{item.title}</h2>
                <p className="text-sm text-[#6B5E57] mt-1.5 leading-relaxed">{item.details}</p>
              </div>

              <div className="pt-3 border-t border-theme flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    user ? setActiveRespondId(activeRespondId === item.id ? null : item.id) : onRequireSignIn()
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>
                    {item.kind === 'need_help' || item.kind === 'seek_mentor'
                      ? 'Offer to Help / Mentor'
                      : 'Connect & Learn'}
                  </span>
                </button>

                {item.isOwner && (
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(item)}
                    className="px-3.5 py-2 rounded-lg border border-theme text-xs font-semibold text-[#1E1916] hover:bg-theme-muted cursor-pointer"
                  >
                    {item.status === 'resolved' ? 'Reopen Request' : 'Mark Resolved'}
                  </button>
                )}
              </div>

              {activeRespondId === item.id && (
                <form onSubmit={(e) => handleRespond(item.id, e)} className="pt-2 space-y-2">
                  <textarea
                    rows={2}
                    required
                    value={respondMessage}
                    onChange={(e) => setRespondMessage(e.target.value)}
                    placeholder="Introduce yourself and suggest how or when you can connect..."
                    className="w-full px-3.5 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveRespondId(null)}
                      className="px-3 py-1.5 text-xs text-[#6B5E57] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[#2E6F5E] text-white text-xs font-semibold cursor-pointer"
                    >
                      Send Connection
                    </button>
                  </div>
                </form>
              )}

              {item.matches.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-[#1E1916] flex items-center gap-1.5">
                    <HandHeart className="w-3.5 h-3.5 text-[#2E6F5E]" />
                    <span>Community Connections ({item.matches.length})</span>
                  </div>
                  {item.matches.map((m) => (
                    <div key={m.id} className="p-3 rounded-xl bg-theme-canvas flex items-start gap-2.5">
                      <Avatar src={m.responderAvatar} name={m.responderName} size="sm" />
                      <div>
                        <div className="text-xs font-semibold text-[#1E1916]">
                          {m.responderName}{' '}
                          <span className="font-normal text-[#6B5E57]">· @{m.responderUsername}</span>
                        </div>
                        <p className="text-xs text-[#6B5E57] mt-0.5">{m.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-lg bg-white border border-theme rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">Publish Help or Mentorship Post</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-2 text-[#6B5E57] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Type *</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as HelpRequestItem['kind'])}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              >
                {(Object.entries(KIND_LABELS) as Array<[HelpRequestItem['kind'], string]>).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#6B5E57] mt-1">Ask or offer help</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Topic / Skill *</label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. React, CV Review"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Main skill or topic</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Availability</label>
                <input
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="e.g. Evenings GMT"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Best time to chat</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Headline *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Short summary of your request or offer"
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">One clear line</p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Details *</label>
              <textarea
                rows={3}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Context or goal</p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg border border-theme text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
              >
                Publish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
