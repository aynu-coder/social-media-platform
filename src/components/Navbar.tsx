import React from 'react';
import {
  Briefcase,
  Calendar,
  Compass,
  GraduationCap,
  HandHeart,
  Home,
  LogOut,
  PenSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  Users,
} from 'lucide-react';
import type { CurrentUser, PillarTab } from '../types';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  activeTab: PillarTab;
  onSelectTab: (tab: PillarTab) => void;
  user: CurrentUser | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  user,
  onSignIn,
  onSignOut,
}) => {
  const topNavItems: Array<{ id: PillarTab; label: string }> = [
    { id: 'community', label: 'Feed' },
    { id: 'create', label: 'Post' },
    { id: 'connections', label: 'People' },
    { id: 'opportunities', label: 'Jobs' },
    { id: 'help', label: 'Help' },
    { id: 'marketplace', label: 'Market' },
    { id: 'events', label: 'Events' },
  ];

  const isTabActive = (id: PillarTab) =>
    activeTab === id || (id === 'community' && activeTab === 'explore');

  const isRegistered = Boolean(user && user.onboardingComplete);

  return (
    <>
      <header className="sticky top-0 z-40 bg-header-dark border-b border-[#2B2225]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-4 sm:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('community')}
            className="font-display text-2xl font-semibold tracking-tight text-[#FAF6F2] whitespace-nowrap shrink-0 hover:text-[#F4B6C2] transition-colors cursor-pointer"
          >
            HerCircle
          </button>

          {/* Zone 2: Navigation links */}
          {isRegistered ? (
            <nav className="hidden lg:flex items-center gap-5 text-sm font-medium">
              {topNavItems.map((item) => {
                const active = isTabActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                      active
                        ? 'text-white border-[#DD2A7B] font-semibold'
                        : 'text-white/70 border-transparent hover:text-white hover:border-white/30'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden lg:block text-xs text-white/70">
              Verified Women&apos;s Community
            </div>
          )}

          {/* Zone 3: App Install + Settings Bar + Member Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {isRegistered && (
              <button
                type="button"
                onClick={() => onSelectTab('settings')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-story-gradient text-white border-transparent'
                    : 'border-white/20 bg-white/10 hover:bg-white/15 text-[#FAF6F2]'
                }`}
                aria-label="Settings"
                title="Settings & App Colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer text-[#FAF6F2]"
                >
                  <Avatar src={user.avatarUrl} name={user.fullName} size="sm" hasStoryRing />
                  <span className="hidden sm:inline text-sm font-medium max-w-[100px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  {user.verificationStatus === 'verified' && (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" aria-label="Verified" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="p-2 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3.5 py-2 rounded-lg bg-story-gradient text-white text-xs sm:text-sm font-semibold transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
              >
                Register / Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      {isRegistered && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#141112]/95 text-[#FAF6F2] backdrop-blur-md border-t border-[#2B2225] pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            {[
              { id: 'community' as PillarTab, label: 'Feed', icon: Home },
              { id: 'create' as PillarTab, label: 'Post', icon: PenSquare },
              { id: 'connections' as PillarTab, label: 'People', icon: Users },
              { id: 'opportunities' as PillarTab, label: 'Jobs', icon: Briefcase },
              { id: 'settings' as PillarTab, label: 'Settings', icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] transition-colors cursor-pointer ${
                    active ? 'text-[#F472B6]' : 'text-white/70'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};

export const DesktopPillarRail: React.FC<{
  activeTab: PillarTab;
  onSelectTab: (tab: PillarTab) => void;
  user: CurrentUser | null;
}> = ({ activeTab, onSelectTab, user }) => {
  const items: Array<{
    id: PillarTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'community', label: 'Feed', subtitle: 'Stories & talks', icon: Home },
    { id: 'create', label: 'Write Post', subtitle: 'Share a story or question', icon: PenSquare },
    { id: 'connections', label: 'People & Groups', subtitle: 'Follow & join circles', icon: Users },
    { id: 'explore', label: 'Explore', subtitle: 'Trending topics', icon: Compass },
    { id: 'opportunities', label: 'Opportunities', subtitle: 'Jobs & scholarships', icon: Briefcase },
    { id: 'help', label: 'Help Hub', subtitle: 'Mentors & skill swap', icon: HandHeart },
    { id: 'marketplace', label: 'Marketplace', subtitle: 'Women-owned brands', icon: ShoppingBag },
    { id: 'learning', label: 'Learning Hub', subtitle: 'Study pods & CV prep', icon: GraduationCap },
    { id: 'events', label: 'Events', subtitle: 'Workshops & chapters', icon: Calendar },
  ];

  if (user) {
    items.push({ id: 'profile', label: 'Profile', subtitle: `@${user.username}`, icon: UserIcon });
    items.push({ id: 'settings', label: 'Settings', subtitle: 'Colors, bio & privacy', icon: Settings });
  }

  return (
    <aside className="hidden lg:block w-60 shrink-0">
      <div className="sticky top-22 space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-start gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-white border border-theme-primary text-[#1E1916] shadow-xs'
                  : 'text-[#6B5E57] hover:bg-theme-muted/70 hover:text-[#1E1916]'
              }`}
            >
              <Icon className={`w-4 h-4 mt-1 shrink-0 ${active ? 'text-theme-primary' : 'text-[#6B5E57]'}`} />
              <div className="min-w-0">
                <div className={`text-sm truncate ${active ? 'font-semibold text-[#1E1916]' : 'font-medium'}`}>
                  {item.label}
                </div>
                <div className="text-xs text-[#6B5E57] truncate">{item.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
