import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSafeUploadFilename,
  isSafeUploadFilename,
  validateImageBuffer,
} from './storage.ts';

test('isSafeUploadFilename accepts strict UUID-style image filenames and rejects traversal', () => {
  assert.equal(isSafeUploadFilename('550e8400-e29b-41d4-a716-446655440000.jpg'), true);
  assert.equal(isSafeUploadFilename('avatar_123.png'), true);
  assert.equal(isSafeUploadFilename('../secret.jpg'), false);
  assert.equal(isSafeUploadFilename('nested/file.png'), false);
  assert.equal(isSafeUploadFilename('script.svg'), false);
  assert.equal(isSafeUploadFilename('payload.html'), false);
});

test('extractSafeUploadFilename extracts filename only for safe /uploads/ paths', () => {
  assert.equal(extractSafeUploadFilename('/uploads/photo-1.webp'), 'photo-1.webp');
  assert.equal(extractSafeUploadFilename('/uploads/../etc/passwd'), null);
  assert.equal(extractSafeUploadFilename('/images/hero.jpg'), null);
  assert.equal(extractSafeUploadFilename(null), null);
});

test('validateImageBuffer checks magic bytes for JPEG, PNG, and WebP', () => {
  const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const validWebp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
  const fakeJpeg = Buffer.from('<script>alert(1)</script>', 'utf8');

  assert.equal(validateImageBuffer(validJpeg, 'pic.jpg', 'image/jpeg').valid, true);
  assert.equal(validateImageBuffer(validPng, 'pic.png', 'image/png').valid, true);
  assert.equal(validateImageBuffer(validWebp, 'pic.webp', 'image/webp').valid, true);
  assert.equal(validateImageBuffer(fakeJpeg, 'pic.jpg', 'image/jpeg').valid, false);
  assert.equal(validateImageBuffer(validPng, 'pic.jpg', 'image/jpeg').valid, false);
});
