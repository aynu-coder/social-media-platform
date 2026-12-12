import React, { useEffect, useState } from 'react';
import { Bookmark, Check, ExternalLink, Plus, Search, X } from 'lucide-react';
import type { CurrentUser, OpportunityItem } from '../types';
import { apiFetch, safeExternalHref } from '../lib/api';

interface OpportunitiesViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'job', label: 'Jobs' },
  { id: 'remote', label: 'Remote' },
  { id: 'internship', label: 'Internships' },
  { id: 'scholarship', label: 'Scholarships' },
  { id: 'competition', label: 'Hackathons' },
  { id: 'volunteer', label: 'Volunteer' },
  { id: 'freelance', label: 'Freelance' },
  { id: 'saved', label: 'Saved & Applied' },
];

const CATEGORY_NAMES: Record<OpportunityItem['category'], string> = {
  job: 'Full-Time Role',
  remote: 'Remote Work',
  internship: 'Internship',
  scholarship: 'Scholarship',
  competition: 'Competition & Hackathon',
  volunteer: 'Volunteer',
  freelance: 'Freelance Project',
};

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({ user, onRequireSignIn }) => {
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [category, setCategory] = useState<OpportunityItem['category']>('remote');
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [location, setLocation] = useState('');
  const [compensation, setCompensation] = useState('');
  const [deadline, setDeadline] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const loadOpportunities = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pillars/opportunities');
      if (res.ok) {
        const data = await res.json();
        setItems(data.opportunities || []);
      }
    } catch {
      // keep existing state on transient fetch errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOpportunities();
  }, [user?.id]);

  const handleSaveStatus = async (id: number, status: 'saved' | 'applied') => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/pillars/opportunities/${id}/save`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, viewerStatus: data.viewerStatus } : it)));
      }
    } catch {
      // ignore transient network errors
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch('/api/pillars/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title,
          organization,
          location,
          compensation,
          deadline,
          applyUrl,
          description,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not publish opportunity.');
        return;
      }
      setItems((prev) => [data.opportunity, ...prev]);
      setShowModal(false);
      setTitle('');
      setOrganization('');
      setLocation('');
      setCompensation('');
      setDeadline('');
      setApplyUrl('');
      setDescription('');
    } catch {
      setFormError('Network error while publishing opportunity.');
    }
  };

  const filtered = items.filter((item) => {
    if (filter === 'saved') {
      if (!item.viewerStatus) return false;
    } else if (filter !== 'all' && item.category !== filter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-theme rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-theme-primary">Opportunities — A place to grow</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916] mt-1">
            Careers, Scholarships, Hackathons & Freelance Leads
          </h1>
          <p className="text-sm text-[#6B5E57] mt-1">
            Save openings to your tracker and apply directly through each employer’s application process.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowModal(true) : onRequireSignIn())}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-theme-primary text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Share Opportunity</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-theme rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B5E57] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by role, organization, scholarship, or location..."
            className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-theme-canvas border border-theme rounded-lg focus:outline-none focus:border-theme-primary"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat.id
                  ? 'bg-[#1E1916] text-white'
                  : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="bg-white border border-theme rounded-2xl p-6 h-48 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-theme rounded-2xl p-10 text-center">
          <h3 className="font-display text-lg font-semibold text-[#1E1916]">No opportunities match this filter</h3>
          <p className="text-sm text-[#6B5E57] mt-1">Try another category or share an opening with the community.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const safeApply = safeExternalHref(item.applyUrl);
            return (
              <article
                key={item.id}
                className="bg-white border border-theme rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-theme-primary">{CATEGORY_NAMES[item.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.organization}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.location}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#1E1916] leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm text-[#6B5E57] leading-relaxed">{item.description}</p>
                  <div className="text-xs text-[#1E1916] font-medium flex flex-wrap items-center gap-2 pt-1">
                    {item.compensation && <span className="font-mono-tabular">{item.compensation}</span>}
                    {item.compensation && item.deadline && <span aria-hidden="true">·</span>}
                    {item.deadline && <span className="text-[#6B5E57]">Deadline: {item.deadline}</span>}
                  </div>
                </div>

                <div className="pt-3 border-t border-theme flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveStatus(item.id, 'saved')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        item.viewerStatus === 'saved'
                          ? 'border-theme-primary bg-theme-muted text-theme-primary'
                          : 'border-theme text-[#6B5E57] hover:text-[#1E1916]'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${item.viewerStatus === 'saved' ? 'fill-current' : ''}`} />
                      <span>{item.viewerStatus === 'saved' ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveStatus(item.id, 'applied')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        item.viewerStatus === 'applied'
                          ? 'border-[#2E6F5E] bg-[#2E6F5E]/10 text-[#2E6F5E]'
                          : 'border-theme text-[#6B5E57] hover:text-[#1E1916]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{item.viewerStatus === 'applied' ? 'Applied' : 'Mark Applied'}</span>
                    </button>
                  </div>

                  {safeApply && (
                    <a
                      href={safeApply}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1E1916] hover:bg-[#352C27] text-white text-xs font-semibold transition-colors"
                    >
                      <span>Apply</span>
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
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">Share an Opportunity</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-2 text-[#6B5E57] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && <p className="text-xs text-[#B42318] font-medium">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as OpportunityItem['category'])}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                >
                  {Object.entries(CATEGORY_NAMES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#6B5E57] mt-1">Filter tab category</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Organization *</label>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Company or host</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Junior Product Designer (Remote)"
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Role or award name</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Location *</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Remote / City"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">City or Remote</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Pay / Grant</label>
                <input
                  type="text"
                  value={compensation}
                  onChange={(e) => setCompensation(e.target.value)}
                  placeholder="e.g. $5,000"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Salary or prize</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deadline</label>
                <input
                  type="text"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  placeholder="e.g. Feb 20"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Closing date</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Apply Link (https://...) *</label>
              <input
                type="url"
                required
                value={applyUrl}
                onChange={(e) => setApplyUrl(e.target.value)}
                placeholder="https://company.com/careers/role"
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Official application URL</p>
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
              <p className="text-[11px] text-[#6B5E57] mt-1">Key details & requirements</p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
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
