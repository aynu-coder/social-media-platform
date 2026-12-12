import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import authRoutes from './src/routes/auth.ts';
import userRoutes from './src/routes/users.ts';
import groupRoutes from './src/routes/groups.ts';
import postRoutes from './src/routes/posts.ts';
import pillarRoutes from './src/routes/pillars.ts';
import { UPLOADS_DIR } from './src/utils/security.ts';

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Serve user uploads & generated editorial images safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );
  app.use('/src/assets/images', express.static(path.resolve(process.cwd(), 'src/assets/images')));

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/pillars', pillarRoutes);

  // Error handler for multer / JSON / API errors
  app.use((err: Error & { status?: number; code?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    console.error('API Error:', err.message);
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 400;
    const isMulterError = err.name === 'MulterError' || err.message.includes('Only JPEG, PNG, and WebP');
    const safeMessage =
      status < 500 && (isMulterError || err.name === 'SyntaxError')
        ? err.name === 'SyntaxError'
          ? 'Invalid JSON request payload.'
          : err.message
        : 'Request could not be completed.';
    res.status(status).json({ error: safeMessage });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`HerCircle server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
