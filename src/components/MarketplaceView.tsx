import React, { useEffect, useState } from 'react';
import { ExternalLink, Image as ImageIcon, Plus, Search, Trash2, X } from 'lucide-react';
import type { CurrentUser, MarketplaceItem } from '../types';
import { apiFetch, safeExternalHref } from '../lib/api';
import { Avatar } from './Avatar';

interface MarketplaceViewProps {
  user: CurrentUser | null;
  onRequireSignIn: () => void;
  onViewProfile: (userId: number) => void;
}

const OFFERING_LABELS: Record<MarketplaceItem['offeringType'], string> = {
  product: 'Women-Owned Product',
  service: 'Service Offering',
  collaboration: 'Seeking Collaborator',
};

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  user,
  onRequireSignIn,
  onViewProfile,
}) => {
  const [listings, setListings] = useState<MarketplaceItem[]>([]);
  const [offeringFilter, setOfferingFilter] = useState<'all' | MarketplaceItem['offeringType']>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Design & Brand');
  const [offeringType, setOfferingType] = useState<MarketplaceItem['offeringType']>('service');
  const [priceRange, setPriceRange] = useState('');
  const [location, setLocation] = useState('');
  const [contactLink, setContactLink] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadListings = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pillars/marketplace');
      if (res.ok) {
        const data = await res.json();
        setListings(data.listings || []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, [user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!user) {
      onRequireSignIn();
      return;
    }
    const fd = new FormData();
    fd.append('businessName', businessName);
    fd.append('category', category);
    fd.append('offeringType', offeringType);
    fd.append('priceRange', priceRange);
    fd.append('location', location);
    fd.append('contactLink', contactLink);
    fd.append('description', description);
    if (imageFile) fd.append('image', imageFile);

    try {
      const res = await apiFetch('/api/pillars/marketplace', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not publish listing.');
        return;
      }
      setListings((prev) => [data.listing, ...prev]);
      setShowModal(false);
      setBusinessName('');
      setPriceRange('');
      setLocation('');
      setContactLink('');
      setDescription('');
      setImageFile(null);
    } catch {
      setFormError('Network error while publishing listing.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await apiFetch(`/api/pillars/marketplace/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setListings((prev) => prev.filter((l) => l.id !== id));
      }
    } catch {
      // ignore transient network errors
    }
  };

  const filtered = listings.filter((item) => {
    if (offeringFilter !== 'all' && item.offeringType !== offeringFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.businessName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header Showcase */}
      <div className="bg-white border border-theme rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-theme-primary">Women Supporting Women — Marketplace</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916] mt-1">
            Discover Women-Owned Businesses, Services & Collaborators
          </h1>
          <p className="text-sm text-[#6B5E57] mt-2">
            Promote your small business, hire skilled women freelancers, find creative partners, and buy directly from makers in the community.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => (user ? setShowModal(true) : onRequireSignIn())}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>List Your Business or Service</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[200px]">
          <img
            src="/src/assets/images/marketplace_ceramics_studio_1797075502899.jpg"
            alt="Artisanal ceramic tableware crafted by a women-owned small business"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-theme rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: 'All Listings' },
            { id: 'product' as const, label: 'Products & Brands' },
            { id: 'service' as const, label: 'Services' },
            { id: 'collaboration' as const, label: 'Collaborations' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOfferingFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                offeringFilter === tab.id ? 'bg-[#1E1916] text-white' : 'bg-theme-muted text-[#6B5E57] hover:text-[#1E1916]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-[#6B5E57] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shops, services..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-theme-canvas border border-theme rounded-lg"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="bg-white border border-theme rounded-2xl h-72 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((item) => {
            const safeImg = safeExternalHref(item.imageUrl);
            const safeLink = safeExternalHref(item.contactLink);
            return (
              <article
                key={item.id}
                className="bg-white border border-theme rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {safeImg ? (
                    <img
                      src={safeImg}
                      alt={item.businessName}
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover bg-theme-muted"
                    />
                  ) : (
                    <div className="w-full h-36 bg-theme-muted flex items-center justify-center px-6">
                      <span className="font-display text-xl text-[#1E1916]">{item.businessName}</span>
                    </div>
                  )}

                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-theme-primary">
                        {OFFERING_LABELS[item.offeringType]} · {item.category}
                      </span>
                      {item.isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-[#6B5E57] hover:text-theme-primary cursor-pointer"
                          aria-label="Delete listing"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[#1E1916]">{item.businessName}</h2>
                    <p className="text-sm text-[#6B5E57] leading-relaxed">{item.description}</p>
                    <div className="text-xs text-[#1E1916] font-medium pt-1">
                      <span className="font-mono-tabular">{item.priceRange}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="text-[#6B5E57]">{item.location}</span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-theme flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onViewProfile(item.owner.id)}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar src={item.owner.avatarUrl} name={item.owner.fullName} size="sm" />
                    <span className="text-xs font-medium text-[#1E1916] truncate">
                      By {item.owner.fullName}
                    </span>
                  </button>
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1E1916] hover:bg-[#352C27] text-white text-xs font-semibold shrink-0"
                    >
                      <span>Visit / Inquire</span>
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
              <h3 className="font-display text-xl font-semibold text-[#1E1916]">List Business or Service</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-2 text-[#6B5E57] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && <p className="text-xs text-[#B42318] font-medium">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Business Name *</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Shop or brand name</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Type *</label>
                <select
                  value={offeringType}
                  onChange={(e) => setOfferingType(e.target.value as MarketplaceItem['offeringType'])}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                >
                  <option value="product">Product / Brand</option>
                  <option value="service">Service</option>
                  <option value="collaboration">Collaboration</option>
                </select>
                <p className="text-[11px] text-[#6B5E57] mt-1">Listing section</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Craft, Tech, Design</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Price / Rate *</label>
                <input
                  type="text"
                  required
                  value={priceRange}
                  onChange={(e) => setPriceRange(e.target.value)}
                  placeholder="$50 – $150"
                  className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
                />
                <p className="text-[11px] text-[#6B5E57] mt-1">Price or split</p>
              </div>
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
                <p className="text-[11px] text-[#6B5E57] mt-1">City or Worldwide</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Website / Link (https://...) *</label>
              <input
                type="url"
                required
                value={contactLink}
                onChange={(e) => setContactLink(e.target.value)}
                placeholder="https://yourbusiness.com"
                className="w-full px-3 py-2 text-sm bg-theme-canvas border border-theme rounded-lg"
              />
              <p className="text-[11px] text-[#6B5E57] mt-1">Shop or booking link</p>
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
              <p className="text-[11px] text-[#6B5E57] mt-1">What you offer</p>
            </div>

            <div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#6B5E57] cursor-pointer">
                <ImageIcon className="w-4 h-4 text-theme-primary" />
                <span>{imageFile ? imageFile.name : 'Upload photo (optional)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
              <p className="text-[11px] text-[#6B5E57] mt-1">Up to 5 MB</p>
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
                Publish Listing
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
