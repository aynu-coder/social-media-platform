import express from 'express';
import cors from 'cors';
import path from 'path';
import authRoutes from './routes/auth.ts';
import userRoutes from './routes/users.ts';
import groupRoutes from './routes/groups.ts';
import postRoutes from './routes/posts.ts';
import pillarRoutes from './routes/pillars.ts';
import { readUploadedAsset } from './services/storage.ts';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Serve uploaded images safely from Neon S3-compatible storage (with local fallback)
  app.get('/uploads/:filename', async (req, res, next) => {
    try {
      const asset = await readUploadedAsset(req.params.filename);
      if (!asset) {
        res.status(404).json({ error: 'Image not found.' });
        return;
      }
      res.setHeader('Content-Type', asset.contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(asset.buffer);
    } catch (err) {
      next(err);
    }
  });

  // Backward-compatible static fallback for seeded image paths
  app.use('/images', express.static(path.resolve(process.cwd(), 'public/images')));
  app.use('/src/assets/images', express.static(path.resolve(process.cwd(), 'public/images')));

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/pillars', pillarRoutes);

  // Error handler for multer / JSON / API errors
  app.use(
    (
      err: Error & { status?: number; code?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      console.error('API Error:', err.message);
      const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 400;
      const isUploadOrJsonError =
        err.name === 'MulterError' ||
        err.name === 'SyntaxError' ||
        err.message.includes('Only JPEG, PNG, and WebP') ||
        err.message.includes('Only valid JPEG, PNG, and WebP');
      const safeMessage =
        status < 500 && isUploadOrJsonError
          ? err.name === 'SyntaxError'
            ? 'Invalid JSON request payload.'
            : err.message
          : 'Request could not be completed.';
      res.status(status).json({ error: safeMessage });
    }
  );

  return app;
}
