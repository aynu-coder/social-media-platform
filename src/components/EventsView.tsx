import React, { useEffect, useState } from 'react';
import { Calendar, Check, ExternalLink, MapPin, Plus, Users, X } from 'lucide-react';
import type { CurrentUser, EventItem } from '../types';
import { apiFetch, safeExternalHref } from '../lib/api';

interface EventsViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
}

const EVENT_LABELS: Record<EventItem['eventType'], string> = {
  workshop: 'Online Workshop',
  women_led: 'Women-Led Event',
  university: 'University Community',
  networking: 'Networking Session',
  group_learning: 'Group Learning',
};

export const EventsView: React.FC<EventsViewProps> = ({ user, onRequireSignIn }) => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filter, setFilter] = useState<'all' | EventItem['eventType']>('all');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [eventType, setEventType] = useState<EventItem['eventType']>('workshop');
  const [title, setTitle] = useState('');
  const [hostOrg, setHostOrg] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [locationOrLink, setLocationOrLink] = useState('');
  const [capacity, setCapacity] = useState(60);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pillars/events');
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [user?.id]);

  const handleRsvp = async (id: number) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await apiFetch(`/api/pillars/events/${id}/rsvp`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === id
              ? {
                  ...ev,
                  hasRsvped: data.hasRsvped,
                  rsvpCount: ev.rsvpCount + (data.hasRsvped ? 1 : -1),
                }
              : ev
          )
        );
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
      const res = await apiFetch('/api/pillars/events', {
        method: 'POST',
        body: JSON.stringify({
          eventType,
          title,
          hostOrg,
          startsAt,
          isOnline,
          locationOrLink,
          capacity: Number(capacity) || 60,
          description,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not publish event.');
        return;
      }
      setEvents((prev) => [data.event, ...prev]);
      setShowModal(false);
      setTitle('');
      setHostOrg('');
      setStartsAt('');
      setLocationOrLink('');
      setDescription('');
    } catch {
      setFormError('Network error while publishing event.');
    }
  };

  const filtered = events.filter((ev) => (filter === 'all' ? true : ev.eventType === filter));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-theme rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-theme-primary">Events & Connections</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916] mt-1">
            Workshops, University Chapters & Women-Led Gatherings
          </h1>
          <p className="text-sm text-[#6B5E57] mt-2">
            RSVP to live online workshops, campus meetups, networking sessions, and collaborative group learning events.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => (user ? setShowModal(true) : onRequireSignIn())}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Host an Event</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[200px]">
          <img
            src="/src/assets/images/community_workshop_event_1797075503550.jpg"
            alt="Women leading a live community workshop in a sunlit studio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="bg-white border border-theme rounded-2xl p-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            filter === 'all' ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
          }`}
        >
          All Events
        </button>
        {(Object.entries(EVENT_LABELS) as Array<[EventItem['eventType'], string]>).map(([k, label]) => (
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
          {filtered.map((ev) => {
            const safeLink = ev.isOnline ? safeExternalHref(ev.locationOrLink) : null;
            return (
              <article
                key={ev.id}
                className="bg-white border border-theme rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#6B5E57] flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-theme-primary">{EVENT_LABELS[ev.eventType]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.hostOrg}</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#1E1916]">{ev.title}</h2>
                  <p className="text-sm text-[#6B5E57] leading-relaxed">{ev.description}</p>
                  <div className="pt-1 space-y-1 text-xs text-[#1E1916]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-theme-primary" />
                      <span>{ev.startsAt}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#6B5E57]">
                      <MapPin className="w-3.5 h-3.5 text-theme-primary" />
                      <span>{ev.isOnline ? 'Online Session' : ev.locationOrLink}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-theme flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      ev.hasRsvped
                        ? 'bg-[#2E6F5E] text-white'
                        : 'bg-theme-primary text-white'
                    }`}
                  >
                    {ev.hasRsvped ? <Check className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
                    <span>{ev.hasRsvped ? 'Going' : 'RSVP'}</span>
                    <span className="font-mono-tabular">
                      ({ev.rsvpCount}/{ev.capacity})
                    </span>
                  </button>

                  {safeLink && ev.hasRsvped && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E1916] hover:text-theme-primary"
                    >
                      <span>Join Link</span>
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
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">Host a Community Event</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-2 text-[#6B5E57] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && <p className="text-xs text-[#B42318] font-medium">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Event Type *</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventItem['eventType'])}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                >
                  {(Object.entries(EVENT_LABELS) as Array<[EventItem['eventType'], string]>).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#6B5E57] mt-1">Event category</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Host / Chapter *</label>
                <input
                  type="text"
                  required
                  value={hostOrg}
                  onChange={(e) => setHostOrg(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Club or organizer</p>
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
              <p className="text-[11px] text-[#6B5E57] mt-1">Event name</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date & Time *</label>
                <input
                  type="text"
                  required
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  placeholder="e.g. Feb 12 · 18:00 UTC"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Include timezone</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Capacity</label>
                <input
                  type="number"
                  min={5}
                  max={5000}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Max seats</p>
              </div>
            </div>

            <div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1E1916] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOnline}
                  onChange={(e) => setIsOnline(e.target.checked)}
                  className="accent-[#C84B31]"
                />
                <span>Online event</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {isOnline ? 'Meeting Link (https://...) *' : 'Venue Address *'}
              </label>
              <input
                type={isOnline ? 'url' : 'text'}
                required
                value={locationOrLink}
                onChange={(e) => setLocationOrLink(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">
                {isOnline ? 'Shown after RSVP' : 'Venue address'}
              </p>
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
              <p className="text-[11px] text-[#6B5E57] mt-1">Agenda & speakers</p>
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
                Publish Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
