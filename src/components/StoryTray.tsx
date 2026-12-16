import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  GraduationCap,
  HandHeart,
  MessageSquareHeart,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { CurrentUser, PillarTab } from '../types';

interface StoryHighlight {
  id: string;
  label: string;
  handle: string;
  title: string;
  caption: string;
  image: string;
  tab: PillarTab;
  icon: React.ComponentType<{ className?: string }>;
}

const HIGHLIGHTS: StoryHighlight[] = [
  {
    id: 'stories',
    label: 'Stories',
    handle: '@amara.builds',
    title: 'Real Women, Real Wins',
    caption: 'Share daily wins, honest questions, or post safely in anonymous circles.',
    image: '/images/hero_women_community_1797075505216.jpg',
    tab: 'community',
    icon: MessageSquareHeart,
  },
  {
    id: 'jobs',
    label: 'Jobs',
    handle: '@kora.careers',
    title: 'Remote Roles & Grants',
    caption: 'Browse fellowships, scholarships, and open roles shared by peers.',
    image: '/images/kora_tech_collab_1797084831652.jpg',
    tab: 'opportunities',
    icon: Briefcase,
  },
  {
    id: 'mentors',
    label: 'Mentors',
    handle: '@lin.mentors',
    title: 'Ask or Teach a Skill',
    caption: 'Match directly with mentors for CV prep, pitch reviews, or code help.',
    image: '/images/atelier_pitch_coaching_1797084833558.jpg',
    tab: 'help',
    icon: HandHeart,
  },
  {
    id: 'market',
    label: 'Market',
    handle: '@maya.studio',
    title: 'Women-Owned Brands',
    caption: 'Discover small shops, services, and creative collaborators.',
    image: '/images/marketplace_ceramics_studio_1797075502899.jpg',
    tab: 'marketplace',
    icon: ShoppingBag,
  },
  {
    id: 'study',
    label: 'Study',
    handle: '@nadia.fellow',
    title: 'Study Pods & Tech',
    caption: 'Join free study groups, coding tracks, and interview sprints.',
    image: '/images/university_study_sprint_1797084832212.jpg',
    tab: 'learning',
    icon: GraduationCap,
  },
  {
    id: 'events',
    label: 'Events',
    handle: '@hercircle.live',
    title: 'Workshops & Meetups',
    caption: 'Save your seat for upcoming talks and campus sessions.',
    image: '/images/community_workshop_event_1797075503550.jpg',
    tab: 'events',
    icon: Calendar,
  },
];

interface StoryTrayProps {
  user: CurrentUser | null;
  onOpenCreatePost: () => void;
  onNavigateTab: (tab: PillarTab) => void;
}

export const StoryTray: React.FC<StoryTrayProps> = ({
  onOpenCreatePost,
  onNavigateTab,
}) => {
  const [activeStory, setActiveStory] = useState<StoryHighlight | null>(null);

  return (
    <>
      <section
        aria-label="Space highlights"
        className="bg-[#141112] text-[#FAF6F2] rounded-2xl p-3.5 shadow-sm border border-[#2B2225]"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={onOpenCreatePost}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-story-gradient text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Share Post</span>
          </button>

          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveStory(item)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold text-[#FAF6F2] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5 text-[#F472B6]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activeStory && (
        <div
          className="fixed inset-0 z-50 bg-[#141112]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#141112] text-[#FAF6F2] border border-white/15 rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{activeStory.handle}</div>
                <div className="text-[11px] text-white/65 truncate">{activeStory.label}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                className="p-2 rounded-lg hover:bg-white/10 text-white/80 cursor-pointer"
                aria-label="Close highlight"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <img
                src={activeStory.image}
                alt={activeStory.title}
                className="w-full h-80 object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#141112] via-[#141112]/80 to-transparent p-5 pt-12 space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-white">
                  {activeStory.title}
                </h3>
                <p className="text-xs text-white/85 leading-relaxed">{activeStory.caption}</p>
              </div>
            </div>

            <div className="p-4 flex items-center gap-2 bg-[#141112]">
              <button
                type="button"
                onClick={() => {
                  const target = activeStory.tab;
                  setActiveStory(null);
                  onNavigateTab(target);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-story-gradient text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Open {activeStory.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
