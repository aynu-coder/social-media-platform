import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Calendar,
  GraduationCap,
  HandHeart,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import type { CurrentUser, PillarTab, ThemeColorId } from './types';
import {
  auth,
  completeGoogleRedirectSignIn,
  formatFirebaseAuthError,
  logOut,
  signInWithGoogle,
} from './lib/firebase';
import { apiFetch } from './lib/api';
import { applyThemePalette, THEME_PALETTES } from './lib/themes';
import { DesktopPillarRail, Navbar } from './components/Navbar';
import { CommunityView } from './components/CommunityView';
import { CreatePostView } from './components/CreatePostView';
import { ConnectionsView } from './components/ConnectionsView';
import { OpportunitiesView } from './components/OpportunitiesView';
import { HelpExchangeView } from './components/HelpExchangeView';
import { MarketplaceView } from './components/MarketplaceView';
import { LearningView } from './components/LearningView';
import { EventsView } from './components/EventsView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { RegisterWelcomeView } from './components/RegisterWelcomeView';
import { OfflineIndicator } from './components/OfflineIndicator';

function getStoredTheme(): ThemeColorId {
  try {
    const saved = localStorage.getItem('hercircle_theme');
    if (saved && saved in THEME_PALETTES) {
      return saved as ThemeColorId;
    }
  } catch {
    // ignore storage errors
  }
  return 'rose';
}

export function App() {
  const [activeTab, setActiveTab] = useState<PillarTab>('community');
  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [guestBrowseMode, setGuestBrowseMode] = useState(false);
  const [themeColor, setThemeColor] = useState<ThemeColorId>(getStoredTheme);

  useEffect(() => {
    applyThemePalette(themeColor);
  }, [themeColor]);

  const applyLoadedUser = (loadedUser: CurrentUser) => {
    setUser(loadedUser);
    setAuthError(null);
    if (loadedUser?.themeColor && loadedUser.themeColor in THEME_PALETTES) {
      setThemeColor(loadedUser.themeColor);
      try {
        localStorage.setItem('hercircle_theme', loadedUser.themeColor);
      } catch {
        // ignore
      }
    }
    if (loadedUser?.onboardingComplete) {
      setGuestBrowseMode(false);
    }
  };

  const loadCurrentUser = async (silentOnUnauthorized = false) => {
    try {
      const endpoint = silentOnUnauthorized ? '/api/auth/session' : '/api/auth/me';
      const res = await apiFetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          applyLoadedUser(data.user as CurrentUser);
        } else {
          setUser(null);
        }
      } else if (res.status === 401 && silentOnUnauthorized) {
        setUser(null);
      } else {
        const errData = await res.json().catch(() => ({}));
        setAuthError(
          errData.error || `Could not load your profile (${res.status}).`
        );
        setUser(null);
      }
    } catch {
      if (!silentOnUnauthorized) {
        setAuthError('Network error while connecting to the server.');
      }
      setUser(null);
    }
  };

  useEffect(() => {
    let active = true;
    completeGoogleRedirectSignIn()
      .then(({ error }) => {
        if (active && error) setAuthError(error);
      })
      .catch(() => null);

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        await loadCurrentUser(false);
      } else {
        // Check for an active Email/Password PostgreSQL session cookie
        await loadCurrentUser(true);
      }
      if (active) setAuthLoading(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleChangeThemeColor = async (nextColor: ThemeColorId) => {
    setThemeColor(nextColor);
    try {
      localStorage.setItem('hercircle_theme', nextColor);
    } catch {
      // ignore
    }
    if (user) {
      setUser((prev) => (prev ? { ...prev, themeColor: nextColor } : prev));
      try {
        await apiFetch('/api/auth/me', {
          method: 'PUT',
          body: JSON.stringify({ themeColor: nextColor }),
        });
      } catch {
        // ignore transient errors
      }
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const result = await signInWithGoogle();
      if (result) {
        await loadCurrentUser(false);
        setGuestBrowseMode(false);
      }
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error during logout cleanup
    }
    try {
      await logOut();
    } catch {
      // ignore if signed in via email/password only
    }
    setUser(null);
    setAuthError(null);
    setGuestBrowseMode(false);
    setActiveTab('community');
  };

  const handleSelectTab = (tab: PillarTab) => {
    if (tab === 'profile' && user) {
      setProfileUserId(user.id);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewProfile = (userId: number) => {
    setProfileUserId(userId);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showRegisterFirst = !authLoading && (!user || !user.onboardingComplete) && !guestBrowseMode;

  const handleRequireSignIn = () => {
    setGuestBrowseMode(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-theme-canvas text-[#1E1916] flex flex-col">
      <OfflineIndicator />
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        user={user}
        onSignIn={guestBrowseMode ? () => setGuestBrowseMode(false) : handleSignIn}
        onSignOut={handleSignOut}
      />

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C0] text-sm text-[#B42318] flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {authLoading ? (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12">
          <div className="bg-white border border-theme rounded-2xl p-8 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-theme-muted rounded" />
            <div className="h-10 w-3/4 bg-theme-muted rounded" />
            <div className="h-40 bg-theme-muted rounded-xl" />
          </div>
        </main>
      ) : showRegisterFirst ? (
        <main className="flex-1 w-full">
          <RegisterWelcomeView
            user={user}
            onStartGoogleSignIn={handleSignIn}
            onEmailAuthSuccess={(loggedInUser) => {
              applyLoadedUser(loggedInUser);
              if (loggedInUser.onboardingComplete) {
                setActiveTab('community');
              }
            }}
            onCompletedRegistration={(updated) => {
              applyLoadedUser(updated);
              setGuestBrowseMode(false);
              setActiveTab('community');
            }}
            onEnterAsGuest={() => {
              setGuestBrowseMode(true);
              setActiveTab('opportunities');
            }}
          />
        </main>
      ) : (
        <>
          {guestBrowseMode && (!user || !user.onboardingComplete) && (
            <div className="border-b border-theme bg-white/90 px-4 sm:px-6 py-2.5">
              <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#6B5E57]">
                  <ShieldCheck className="w-4 h-4 text-[#2E6F5E] shrink-0" />
                  <span>Guest preview. Register to post, comment, or follow.</span>
                </span>
                <button
                  type="button"
                  onClick={() => setGuestBrowseMode(false)}
                  className="px-3 py-1.5 rounded-lg bg-theme-primary text-white font-semibold cursor-pointer"
                >
                  Register
                </button>
              </div>
            </div>
          )}

          {/* Mobile secondary bar for Help, Market, Learning & Events */}
          <div className="lg:hidden border-b border-theme bg-white/80 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {[
              { id: 'help' as PillarTab, label: 'Help Hub', icon: HandHeart },
              { id: 'marketplace' as PillarTab, label: 'Market', icon: ShoppingBag },
              { id: 'learning' as PillarTab, label: 'Learning', icon: GraduationCap },
              { id: 'events' as PillarTab, label: 'Events', icon: Calendar },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-theme-primary text-white'
                      : 'bg-theme-canvas text-[#6B5E57] border border-theme'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 flex gap-8 items-start">
            <DesktopPillarRail
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              user={user}
            />

            <div className="flex-1 min-w-0">
              {(activeTab === 'community' || activeTab === 'explore') && (
                <CommunityView
                  key={activeTab}
                  mode={activeTab}
                  user={user}
                  onRequireSignIn={handleRequireSignIn}
                  onViewProfile={handleViewProfile}
                  onOpenCreatePost={() => handleSelectTab('create')}
                  onOpenConnections={() => handleSelectTab('connections')}
                  onNavigateTab={handleSelectTab}
                />
              )}

              {activeTab === 'create' && (
                <CreatePostView
                  user={user}
                  onRequireSignIn={handleRequireSignIn}
                  onPublished={() => handleSelectTab('community')}
                  onBackToFeed={() => handleSelectTab('community')}
                />
              )}

              {activeTab === 'connections' && (
                <ConnectionsView
                  user={user}
                  onRequireSignIn={handleRequireSignIn}
                  onViewProfile={handleViewProfile}
                />
              )}

              {activeTab === 'opportunities' && (
                <OpportunitiesView user={user} onRequireSignIn={handleRequireSignIn} />
              )}

              {activeTab === 'help' && (
                <HelpExchangeView
                  user={user}
                  onRequireSignIn={handleRequireSignIn}
                  onViewProfile={handleViewProfile}
                />
              )}

              {activeTab === 'marketplace' && (
                <MarketplaceView
                  user={user}
                  onRequireSignIn={handleRequireSignIn}
                  onViewProfile={handleViewProfile}
                />
              )}

              {activeTab === 'learning' && (
                <LearningView user={user} onRequireSignIn={handleRequireSignIn} />
              )}

              {activeTab === 'events' && (
                <EventsView user={user} onRequireSignIn={handleRequireSignIn} />
              )}

              {activeTab === 'profile' && (
                <ProfileView
                  targetUserId={profileUserId}
                  currentUser={user}
                  onRequireSignIn={handleRequireSignIn}
                  onOpenSettings={() => handleSelectTab('settings')}
                  onBackToFeed={() => handleSelectTab('community')}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  user={user}
                  themeColor={themeColor}
                  onChangeThemeColor={handleChangeThemeColor}
                  onProfileUpdated={(updated) => setUser(updated)}
                  onRequireSignIn={handleRequireSignIn}
                />
              )}
            </div>
          </main>
        </>
      )}

      <footer className="hidden lg:block border-t border-theme bg-white/60 py-5 px-6 text-xs text-[#6B5E57]">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <span>HerCircle · Verified Women&apos;s Community</span>
          <span>Installable PWA · Anonymous Support Spaces</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
