import crypto from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(crypto.scrypt);

export const SESSION_COOKIE_NAME = 'hc_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const CSRF_HEADER_NAME = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'HerCircle';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_RE.test(normalized);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash || !password) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;

  try {
    const derived = (await scryptAsync(password, salt, 64)) as Buffer;
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function isHttpsRequest(headers: {
  'x-forwarded-proto'?: string | string[];
  host?: string | string[];
}, secureFlag: boolean): boolean {
  if (secureFlag) return true;
  const protoHeader = Array.isArray(headers['x-forwarded-proto'])
    ? headers['x-forwarded-proto'][0]
    : headers['x-forwarded-proto'];
  if (protoHeader && protoHeader.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return false;
}

export function buildSessionCookie(token: string, isHttps: boolean): string {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const encoded = encodeURIComponent(token);
  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
}

export function buildClearSessionCookie(isHttps: boolean): string {
  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

export function isTrustedCsrfRequest(headers: {
  origin?: string | string[];
  host?: string | string[];
  'x-forwarded-host'?: string | string[];
  [key: string]: string | string[] | undefined;
}): boolean {
  const customHeader = headers[CSRF_HEADER_NAME];
  const headerValue = Array.isArray(customHeader) ? customHeader[0] : customHeader;
  if (headerValue === CSRF_HEADER_VALUE) {
    return true;
  }

  const originHeader = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  if (!originHeader) {
    return false;
  }

  const forwardedHost = Array.isArray(headers['x-forwarded-host'])
    ? headers['x-forwarded-host'][0]
    : headers['x-forwarded-host'];
  const hostHeader = Array.isArray(headers.host) ? headers.host[0] : headers.host;
  const expectedHost = (forwardedHost?.split(',')[0] || hostHeader || '').trim().toLowerCase();
  if (!expectedHost) return false;

  try {
    const parsedOrigin = new URL(originHeader);
    return parsedOrigin.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}
