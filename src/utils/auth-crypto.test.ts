import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isTrustedCsrfRequest,
  isValidEmail,
  parseCookieHeader,
  verifyPassword,
} from './auth-crypto.ts';

test('hashPassword and verifyPassword round-trip correctly with unique salts', async () => {
  const h1 = await hashPassword('StrongPass!2026');
  const h2 = await hashPassword('StrongPass!2026');
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword('StrongPass!2026', h1), true);
  assert.equal(await verifyPassword('WrongPass!2026', h1), false);
  assert.equal(await verifyPassword('StrongPass!2026', 'invalid-hash'), false);
  assert.equal(await verifyPassword('StrongPass!2026', null), false);
});

test('session token generation and hashing are deterministic for SHA-256 lookup', () => {
  const token = generateSessionToken();
  assert.ok(token.length >= 32);
  assert.equal(hashSessionToken(token), hashSessionToken(token));
  assert.notEqual(hashSessionToken(token), token);
});

test('isValidEmail accepts standard emails and rejects invalid input', () => {
  assert.equal(isValidEmail('maya@example.com'), true);
  assert.equal(isValidEmail('  Maya.K@uni.edu  '), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
});

test('cookie parsing and secure/local builders work correctly', () => {
  const httpsCookie = buildSessionCookie('abc123', true);
  assert.ok(httpsCookie.includes('HttpOnly'));
  assert.ok(httpsCookie.includes('Secure'));
  assert.ok(httpsCookie.includes('SameSite=None'));
  assert.ok(httpsCookie.includes('Partitioned'));

  const localCookie = buildSessionCookie('abc123', false);
  assert.ok(localCookie.includes('HttpOnly'));
  assert.ok(localCookie.includes('SameSite=Lax'));

  const cleared = buildClearSessionCookie(true);
  assert.ok(cleared.includes('Max-Age=0'));

  const parsed = parseCookieHeader('foo=bar; hc_session=tok%3D123; baz=qux');
  assert.equal(parsed.hc_session, 'tok=123');
});

test('isTrustedCsrfRequest allows matching Origin or X-Requested-With header and blocks cross-site', () => {
  assert.equal(
    isTrustedCsrfRequest({ 'x-requested-with': 'HerCircle', host: 'app.vercel.app' }),
    true
  );
  assert.equal(
    isTrustedCsrfRequest({ origin: 'https://app.vercel.app', host: 'app.vercel.app' }),
    true
  );
  assert.equal(
    isTrustedCsrfRequest({ origin: 'https://evil.example.com', host: 'app.vercel.app' }),
    false
  );
  assert.equal(isTrustedCsrfRequest({ host: 'app.vercel.app' }), false);
});
