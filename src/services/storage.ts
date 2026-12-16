import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from '../db/index.ts';
import { uploadedAssets } from '../db/schema.ts';
import { UPLOADS_DIR } from '../utils/security.ts';

const SAFE_UPLOAD_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

let cachedS3Client: S3Client | null = null;

export function isS3StorageConfigured(): boolean {
  return Boolean(
    process.env['AWS_ENDPOINT_URL_S3'] &&
      process.env['AWS_ACCESS_KEY_ID'] &&
      process.env['AWS_SECRET_ACCESS_KEY'] &&
      process.env['S3_BUCKET']
  );
}

function getS3Client(): S3Client {
  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: process.env['AWS_REGION'] || 'ap-southeast-1',
      endpoint: process.env['AWS_ENDPOINT_URL_S3'],
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env['AWS_ACCESS_KEY_ID']!,
        secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY']!,
      },
    });
  }
  return cachedS3Client;
}

export function isSafeUploadFilename(filename: string): boolean {
  return SAFE_UPLOAD_FILENAME_RE.test(filename);
}

export function extractSafeUploadFilename(publicPath: string | null | undefined): string | null {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return null;
  const candidate = publicPath.slice('/uploads/'.length);
  return isSafeUploadFilename(candidate) ? candidate : null;
}

export function validateImageBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): { valid: boolean; safeExt: string; contentType: string } {
  const ext = path.extname(originalName).toLowerCase();
  const contentType = EXT_TO_CONTENT_TYPE[ext];
  if (!contentType) {
    return { valid: false, safeExt: '', contentType: '' };
  }

  const normalizedMime = mimeType.toLowerCase();
  const mimeMatches =
    (ext === '.png' && normalizedMime === 'image/png') ||
    (ext === '.webp' && normalizedMime === 'image/webp') ||
    ((ext === '.jpg' || ext === '.jpeg') && normalizedMime === 'image/jpeg');

  if (!mimeMatches) {
    return { valid: false, safeExt: '', contentType: '' };
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return { valid: isJpeg, safeExt: ext, contentType };
  }

  if (ext === '.png') {
    const isPng =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    return { valid: isPng, safeExt: ext, contentType };
  }

  if (ext === '.webp') {
    const isWebp =
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    return { valid: isWebp, safeExt: ext, contentType };
  }

  return { valid: false, safeExt: '', contentType: '' };
}

export async function uploadImageAsset(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}): Promise<string> {
  const checked = validateImageBuffer(file.buffer, file.originalname, file.mimetype);
  if (!checked.valid) {
    throw new Error('Only valid JPEG, PNG, and WebP images up to 4MB are allowed.');
  }

  const filename = `${crypto.randomUUID()}${checked.safeExt}`;

  if (isS3StorageConfigured()) {
    const bucket = process.env['S3_BUCKET']!;
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: filename,
        Body: file.buffer,
        ContentType: checked.contentType,
      })
    );
    return `/uploads/${filename}`;
  }

  // Persist directly in PostgreSQL so serverless platforms like Vercel work with only DATABASE_URL
  await db.insert(uploadedAssets).values({
    filename,
    contentType: checked.contentType,
    dataBase64: file.buffer.toString('base64'),
  });
  return `/uploads/${filename}`;
}

export async function readUploadedAsset(
  filename: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isSafeUploadFilename(filename)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_TO_CONTENT_TYPE[ext] || 'application/octet-stream';

  if (isS3StorageConfigured()) {
    try {
      const bucket = process.env['S3_BUCKET']!;
      const result = await getS3Client().send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: filename,
        })
      );
      if (result.Body) {
        const bytes = await result.Body.transformToByteArray();
        return {
          buffer: Buffer.from(bytes),
          contentType: result.ContentType || contentType,
        };
      }
    } catch (err: unknown) {
      const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      const name = (err as { name?: string })?.name;
      if (status !== 404 && name !== 'NoSuchKey') {
        console.error('S3 read error:', err);
      }
    }
  }

  try {
    const [row] = await db
      .select({
        contentType: uploadedAssets.contentType,
        dataBase64: uploadedAssets.dataBase64,
      })
      .from(uploadedAssets)
      .where(eq(uploadedAssets.filename, filename))
      .limit(1);

    if (row) {
      return {
        buffer: Buffer.from(row.dataBase64, 'base64'),
        contentType: row.contentType || contentType,
      };
    }
  } catch (err) {
    console.error('Database upload read error:', err);
  }

  const localPath = path.resolve(UPLOADS_DIR, filename);
  if (!localPath.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  try {
    const buffer = await fs.promises.readFile(localPath);
    return { buffer, contentType };
  } catch {
    return null;
  }
}

export async function deleteUploadedAsset(publicPath: string | null | undefined): Promise<void> {
  const filename = extractSafeUploadFilename(publicPath);
  if (!filename) return;

  if (isS3StorageConfigured()) {
    try {
      const bucket = process.env['S3_BUCKET']!;
      await getS3Client().send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: filename,
        })
      );
    } catch (err) {
      console.error('Failed to remove S3 upload:', err);
    }
  }

  try {
    await db.delete(uploadedAssets).where(eq(uploadedAssets.filename, filename));
  } catch (err) {
    console.error('Failed to remove database upload:', err);
  }

  const localPath = path.resolve(UPLOADS_DIR, filename);
  if (localPath.startsWith(UPLOADS_DIR + path.sep)) {
    fs.unlink(localPath, (err) => {
      if (err && err.code !== 'ENOENT') {
        console.error('Failed to remove local upload:', err.message);
      }
    });
  }
}
