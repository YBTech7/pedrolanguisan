import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { getDb } from './src/server/db.ts';
import { attachOptionalAuth } from './src/server/security.ts';
import { authAndPublicRouter } from './src/server/routes/authAndPublic.ts';
import { membershipRouter } from './src/server/routes/membership.ts';
import { genealogyAndHeritageRouter } from './src/server/routes/genealogyAndHeritage.ts';
import { governanceAndElectionsRouter } from './src/server/routes/governanceAndElections.ts';
import { financeCommunityAdminRouter } from './src/server/routes/financeCommunityAdmin.ts';

export function createApp() {
  // Initialize SQLite schema & authoritative reference catalogs on boot
  getDb();

  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (omits X-Frame-Options to remain compatible with preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(attachOptionalAuth);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', institution: 'Pedro Perlas Languisan Association (PPLA)' });
  });

  // Mount all 6 integrated institutional platform APIs
  app.use('/api', authAndPublicRouter);
  app.use('/api', membershipRouter);
  app.use('/api', genealogyAndHeritageRouter);
  app.use('/api', governanceAndElectionsRouter);
  app.use('/api', financeCommunityAdminRouter);

  // Centralized API 404 & error handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Requested institutional API endpoint was not found.' });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected institutional server error occurred.' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Build output missing. Run npm run build.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PPLA Institutional Server running on http://0.0.0.0:${port}`);
  });
}

// Only bind listener when executed directly (allows automated test suite to import createApp cleanly)
const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));
if (isMain) {
  startServer().catch((err) => {
    console.error('Failed to start PPLA server:', err);
    process.exit(1);
  });
}
