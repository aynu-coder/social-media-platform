import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Users, X } from 'lucide-react';
import type { CurrentUser, LearningItem } from '../types';
import { apiFetch, safeExternalHref } from '../lib/api';

interface LearningViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
}

const LEARNING_LABELS: Record<LearningItem['category'], string> = {
  free_resource: 'Free Resource',
  study_group: 'Study Group',
  tech_community: 'Programming & Tech',
  cv_interview: 'CV & Interview Prep',
  skill_session: 'Skill-Sharing Session',
  mentorship_program: 'Mentorship Program',
};

export const LearningView: React.FC<LearningViewProps> = ({ user, onRequireSignIn }) => {
  const [items, setItems] = useState<LearningItem[]>([]);
  const [filter, setFilter] = useState<'all' | LearningItem['category']>('all');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [category, setCategory] = useState<LearningItem['category']>('study_group');
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('All Levels');
  const [format, setFormat] = useState('Weekly Study Circle');
  const [schedule, setSchedule] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [description, setDescription] = useState('');

  const loadLearning = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pillars/learning');
      if (res.ok) {
        const data = await res.json();
        setItems(data.resources || []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLearning();
  }, [user?.id]);

  const handleJoin = async (id: number) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/pillars/learning/${id}/join`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
          prev.map((it) =>
            it.id === id
              ? {
                  ...it,
                  hasJoined: data.hasJoined,
                  participantsCount: it.participantsCount + (data.hasJoined ? 1 : -1),
                }
              : it
          )
        );
      }
    } catch {
      // ignore transient network errors
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch('/api/pillars/learning', {
        method: 'POST',
        body: JSON.stringify({ category, title, level, format, schedule, linkUrl, description }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) => [data.resource, ...prev]);
        setShowModal(false);
        setTitle('');
        setSchedule('');
        setLinkUrl('');
        setDescription('');
      }
    } catch {
      // ignore transient network errors
    }
  };

  const filtered = items.filter((it) => (filter === 'all' ? true : it.category === filter));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-theme rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-theme-primary">Learning & Development</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916] mt-1">
            Study Groups, Tech Communities, CV Prep & Mentorship Tracks
          </h1>
          <p className="text-sm text-[#6B5E57] mt-1">
            Access free learning guides, join weekly coding and interview prep circles, or start your own study pod.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowModal(true) : onRequireSignIn())}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-theme-primary text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Share Resource / Cohort</span>
        </button>
      </div>

      <div className="bg-white border border-theme rounded-2xl p-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            filter === 'all' ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
          }`}
        >
          All Tracks
        </button>
        {(Object.entries(LEARNING_LABELS) as Array<[LearningItem['category'], string]>).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filter === k ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="bg-white border border-theme rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const safeUrl = safeExternalHref(item.linkUrl);
            return (
              <article
                key={item.id}
                className="bg-white border border-theme rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-theme-primary">{LEARNING_LABELS[item.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.format}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#1E1916]">{item.title}</h2>
                  <p className="text-sm text-[#6B5E57] leading-relaxed">{item.description}</p>
                  {item.schedule && (
                    <div className="text-xs font-medium text-[#2E6F5E] pt-1">
                      Schedule: {item.schedule}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-theme flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleJoin(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      item.hasJoined
                        ? 'bg-[#2E6F5E]/12 text-[#2E6F5E]'
                        : 'bg-theme-primary text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{item.hasJoined ? 'Joined' : 'Join Circle'}</span>
                    <span className="font-mono-tabular">({item.participantsCount})</span>
                  </button>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E1916] hover:text-theme-primary"
                    >
                      <span>Open Guide</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg bg-white border border-theme rounded-2xl p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">Share Learning Resource or Group</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-2 text-[#6B5E57] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LearningItem['category'])}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                >
                  {(Object.entries(LEARNING_LABELS) as Array<[LearningItem['category'], string]>).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#6B5E57] mt-1">Track tab</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Level</label>
                <input
                  type="text"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Beginner or All Levels</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Group or guide name</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Format</label>
                <input
                  type="text"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Guide or live pod</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Schedule</label>
                <input
                  type="text"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. Thursdays 18:00 UTC"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Time or Self-paced</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Link (optional https://...)</label>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Handbook or course URL</p>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Description *</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">What members will learn</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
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
