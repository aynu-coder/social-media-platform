import path from 'path';
import fs from 'fs';

export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/src/assets/images/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeText(value: string, maxLen = 4000): string {
  return value.trim().slice(0, maxLen);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const ADJECTIVES = ['Quiet', 'Warm', 'Gentle', 'Bright', 'Steady', 'Kind', 'Brave', 'Calm', 'Clear', 'Sunlit'];
const NOUNS = ['Cedar', 'Harbor', 'Willow', 'Meadow', 'Lark', 'Sage', 'Linen', 'Amber', 'Brook', 'Fern'];

export function generateAnonymousAlias(seedNum?: number): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const suffix = seedNum ?? Math.floor(10 + Math.random() * 89);
  return `${adj} ${noun} ${suffix}`;
}

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export function safeUnlinkUpload(publicPath: string | null | undefined): void {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const relative = path.basename(publicPath);
  if (!relative || relative === '.gitkeep') return;
  const resolvedPath = path.resolve(UPLOADS_DIR, relative);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    return;
  }
  fs.unlink(resolvedPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to remove upload file:', err.message);
    }
  });
}
