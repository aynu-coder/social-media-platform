import React, { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  KeyRound,
  Palette,
  Shield,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';
import type { CurrentUser, ThemeColorId } from '../types';
import { apiFetch } from '../lib/api';
import { THEME_PALETTES } from '../lib/themes';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: CurrentUser | null;
  themeColor: ThemeColorId;
  onChangeThemeColor: (color: ThemeColorId) => void;
  onProfileUpdated: (user: CurrentUser) => void;
  onRequireSignIn: () => void;
}

type SettingsSection = 'appearance' | 'profile' | 'privacy' | 'app';

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  themeColor,
  onChangeThemeColor,
  onProfileUpdated,
  onRequireSignIn,
}) => {
  const [section, setSection] = useState<SettingsSection>('appearance');

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [location, setLocation] = useState(user?.location || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [interestsInput, setInterestsInput] = useState((user?.interests || []).join(', '));
  const [skillsInput, setSkillsInput] = useState((user?.skills || []).join(', '));
  const [anonymousAlias, setAnonymousAlias] = useState(user?.anonymousAlias || '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const fd = new FormData();
      fd.append('fullName', fullName.trim());
      fd.append('username', username.trim());
      fd.append('headline', headline.trim());
      fd.append('location', location.trim());
      fd.append('bio', bio.trim());
      fd.append('anonymousAlias', anonymousAlias.trim());
      fd.append('themeColor', themeColor);
      fd.append('interests', interestsInput);
      fd.append('skills', skillsInput);
      fd.append('onboardingComplete', 'true');
      if (avatarFile) fd.append('avatar', avatarFile);

      const res = await apiFetch('/api/auth/me', {
        method: 'PUT',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');

      onProfileUpdated({ ...user, ...data.user });
      setAvatarFile(null);
      setSavedMsg('Settings saved');
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = () => {
    if (!user?.inviteCode || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(user.inviteCode)
      .then(() => {
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white border border-theme rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E1916]">
            Settings
          </h1>
          <p className="text-sm text-[#6B5E57] mt-1">
            Colors, profile info, privacy, and app install.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F5E]">
            <Check className="w-4 h-4" />
            {savedMsg}
          </span>
        )}
      </div>

      {/* Settings Sub-Navigation Bar */}
      <div className="bg-white border border-theme rounded-2xl p-2 flex flex-wrap gap-1.5">
        {[
          { id: 'appearance' as const, label: 'App Colors', icon: Palette },
          { id: 'profile' as const, label: 'Profile & Bio', icon: UserIcon },
          { id: 'privacy' as const, label: 'Privacy & Invite', icon: Shield },
          { id: 'app' as const, label: 'Mobile App', icon: Smartphone },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-theme-primary text-white'
                  : 'text-[#6B5E57] hover:bg-theme-muted hover:text-[#1E1916]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F5C2C0] text-xs text-[#B42318]">
          {error}
        </div>
      )}

      {/* Section 1: App Color Theme */}
      {section === 'appearance' && (
        <section className="bg-white border border-theme rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1E1916]">
              App Color Theme
            </h2>
            <p className="text-xs text-[#6B5E57] mt-0.5">
              Changes buttons, highlights, and background warmth.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.values(THEME_PALETTES).map((palette) => {
              const active = palette.id === themeColor;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => {
                    onChangeThemeColor(palette.id);
                    setSavedMsg(`Theme changed to ${palette.label}`);
                    setTimeout(() => setSavedMsg(null), 2200);
                  }}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                    active
                      ? 'border-theme-primary bg-theme-canvas shadow-xs'
                      : 'border-theme bg-white hover:bg-theme-canvas/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-full border border-black/15"
                        style={{ backgroundColor: palette.primary }}
                      />
                      <span
                        className="w-5 h-5 rounded-full border border-black/10"
                        style={{ backgroundColor: palette.background }}
                      />
                    </div>
                    {active && <Check className="w-4 h-4 text-theme-primary" />}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#1E1916]">{palette.label}</div>
                    <div className="text-xs text-[#6B5E57]">{palette.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 2: Profile & Bio */}
      {section === 'profile' && (
        <section className="bg-white border border-theme rounded-2xl p-6">
          {!user ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-sm text-[#6B5E57]">Sign in to edit your profile details.</p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
              >
                Register / Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center gap-4 pb-2 border-b border-theme">
                <Avatar src={user.avatarUrl} name={user.fullName} size="lg" />
                <div>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas hover:bg-theme-muted text-xs font-semibold text-[#1E1916] cursor-pointer">
                    <Camera className="w-4 h-4 text-theme-primary" />
                    <span>{avatarFile ? avatarFile.name : 'Change Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-[#6B5E57] mt-1">JPEG, PNG, or WebP</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Headline</label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Designer · Mentor"
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="London or Remote"
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E1916] mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="A little about you"
                  className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Interests</label>
                  <input
                    type="text"
                    value={interestsInput}
                    onChange={(e) => setInterestsInput(e.target.value)}
                    placeholder="Career, Founders"
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                  <p className="text-[11px] text-[#6B5E57] mt-0.5">Tunes your feed</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">Skills</label>
                  <input
                    type="text"
                    value={skillsInput}
                    onChange={(e) => setSkillsInput(e.target.value)}
                    placeholder="React, CV Review"
                    className="w-full px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                  <p className="text-[11px] text-[#6B5E57] mt-0.5">Shown in search</p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-theme-primary disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Section 3: Privacy & Verification */}
      {section === 'privacy' && (
        <section className="bg-white border border-theme rounded-2xl p-6 space-y-5">
          {!user ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-sm text-[#6B5E57]">Sign in to manage privacy and invites.</p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="px-4 py-2 rounded-lg bg-theme-primary text-white text-xs font-semibold cursor-pointer"
              >
                Register / Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-theme-canvas border border-theme flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#2E6F5E]" />
                  <div>
                    <div className="text-sm font-semibold text-[#1E1916]">
                      {user.verificationStatus === 'verified'
                        ? 'Verified Woman Member'
                        : 'Verification Pending'}
                    </div>
                    <div className="text-xs text-[#6B5E57]">
                      Method: {user.verificationMethod.replace('_', ' ')}
                    </div>
                  </div>
                </div>
              </div>

              {user.inviteCode && (
                <div className="p-4 rounded-xl bg-theme-canvas border border-theme flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <KeyRound className="w-5 h-5 text-theme-primary" />
                    <div>
                      <div className="text-xs font-semibold text-[#1E1916]">
                        Your Invite Code:{' '}
                        <code className="font-mono-tabular bg-white px-2 py-0.5 rounded border border-theme">
                          {user.inviteCode}
                        </code>
                      </div>
                      <div className="text-xs text-[#6B5E57] mt-0.5">
                        Share with women friends joining HerCircle
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-theme bg-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedInvite ? <Check className="w-3.5 h-3.5 text-[#2E6F5E]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedInvite ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-theme">
                <div>
                  <label className="block text-xs font-semibold text-[#1E1916] mb-1">
                    Anonymous Support Alias *
                  </label>
                  <input
                    type="text"
                    required
                    value={anonymousAlias}
                    onChange={(e) => setAnonymousAlias(e.target.value)}
                    className="w-full sm:max-w-sm px-3.5 py-2 rounded-xl border border-theme bg-theme-canvas text-sm"
                  />
                  <p className="text-[11px] text-[#6B5E57] mt-1">
                    Shown instead of your name in anonymous posts
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-theme-primary text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Update Alias'}
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {/* Section 4: Install App */}
      {section === 'app' && (
        <section className="bg-white border border-theme rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1E1916]">
              Install HerCircle App
            </h2>
            <p className="text-xs text-[#6B5E57] mt-0.5">
              Use HerCircle on your phone or desktop home screen.
            </p>
          </div>
          <PWAInstallButton />
        </section>
      )}
    </div>
  );
};
