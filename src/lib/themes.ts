import type { PostCardColorId, ThemeColorId } from '../types';

export interface ThemePalette {
  id: ThemeColorId;
  label: string;
  description: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  background: string;
  surfaceMuted: string;
  border: string;
}

export const THEME_PALETTES: Record<ThemeColorId, ThemePalette> = {
  rose: {
    id: 'rose',
    label: 'Sunset Rose',
    description: 'Signature rose-pink & warm peach cream with dark bar',
    primary: '#D1386C',
    primaryHover: '#B42B5A',
    secondary: '#2E6F5E',
    background: '#FDF7F4',
    surfaceMuted: '#F7EAEF',
    border: '#ECD9E0',
  },
  coral: {
    id: 'coral',
    label: 'Warm Coral',
    description: 'Terracotta coral on sunlit cream',
    primary: '#C84B31',
    primaryHover: '#AD3D26',
    secondary: '#2E6F5E',
    background: '#FAF6F2',
    surfaceMuted: '#F3ECE6',
    border: '#E6DDD5',
  },
  amber: {
    id: 'amber',
    label: 'Golden Glow',
    description: 'Warm sunset amber on cozy ivory',
    primary: '#D96B27',
    primaryHover: '#B85418',
    secondary: '#2E6F5E',
    background: '#FBF8F3',
    surfaceMuted: '#F6EDE1',
    border: '#EADBC8',
  },
  plum: {
    id: 'plum',
    label: 'Plum Berry',
    description: 'Deep fig-plum accent on warm parchment',
    primary: '#8134AF',
    primaryHover: '#682691',
    secondary: '#2E6F5E',
    background: '#FAF6F9',
    surfaceMuted: '#F2EBF4',
    border: '#E4D8EA',
  },
  sage: {
    id: 'sage',
    label: 'Botanical Sage',
    description: 'Calm forest sage paired with warm cream',
    primary: '#2E6F5E',
    primaryHover: '#235749',
    secondary: '#D1386C',
    background: '#F6F8F6',
    surfaceMuted: '#EAF0EC',
    border: '#D8E2DC',
  },
};

export const POST_CARD_COLORS: Array<{
  id: PostCardColorId;
  label: string;
  swatch: string;
  bgClass: string;
  borderClass: string;
}> = [
  {
    id: 'default',
    label: 'Warm White',
    swatch: '#FFFFFF',
    bgClass: 'bg-white',
    borderClass: 'border-[var(--border)]',
  },
  {
    id: 'blush',
    label: 'Rose Blush',
    swatch: '#FDF1F4',
    bgClass: 'bg-[#FDF1F4]',
    borderClass: 'border-[#F3D1DC]',
  },
  {
    id: 'sand',
    label: 'Golden Cream',
    swatch: '#FCF5EB',
    bgClass: 'bg-[#FCF5EB]',
    borderClass: 'border-[#EEDBC3]',
  },
  {
    id: 'lavender',
    label: 'Soft Plum',
    swatch: '#F8F2FA',
    bgClass: 'bg-[#F8F2FA]',
    borderClass: 'border-[#E5D3EC]',
  },
  {
    id: 'sage',
    label: 'Sage Mist',
    swatch: '#F2F7F5',
    bgClass: 'bg-[#F2F7F5]',
    borderClass: 'border-[#CFE0DA]',
  },
];

export function applyThemePalette(themeId: string | undefined | null): ThemePalette {
  const palette =
    themeId && themeId in THEME_PALETTES
      ? THEME_PALETTES[themeId as ThemeColorId]
      : THEME_PALETTES.rose;

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--primary', palette.primary);
    root.style.setProperty('--primary-hover', palette.primaryHover);
    root.style.setProperty('--sage', palette.secondary);
    root.style.setProperty('--background', palette.background);
    root.style.setProperty('--surface-muted', palette.surfaceMuted);
    root.style.setProperty('--border', palette.border);
  }
  return palette;
}
