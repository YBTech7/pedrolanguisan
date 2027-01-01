import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb } from './src/server/db.ts';
import { closeDatabaseConnections, getDatabaseHealth } from './src/server/database.ts';
import { attachSessionUser } from './src/server/security.ts';
import { authAndPublicRouter } from './src/server/routes/authAndPublic.ts';
import { membershipRouter } from './src/server/routes/membership.ts';
import { genealogyAndHeritageRouter } from './src/server/routes/genealogyAndHeritage.ts';
import { governanceAndElectionsRouter } from './src/server/routes/governanceAndElections.ts';
import { financeCommunityAdminRouter } from './src/server/routes/financeCommunityAdmin.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseAllowedOrigins(): string[] {
  const configured = (process.env.PPLA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && !configured.includes(appUrl)) {
    configured.push(appUrl);
  }
  return configured;
}

export function validateProductionConfig(): { warnings: string[] } {
  const warnings: string[] = [];
  if (process.env.NODE_ENV === 'production') {
    // HARD RELEASE GATE: database.ts still routes application reads/writes through node:sqlite.
    // DATABASE_URL currently performs connectivity monitoring only; PostgreSQL is NOT the
    // authoritative runtime adapter. Never boot a production API against ephemeral/local SQLite.
    throw new Error(
      'Production startup blocked: PostgreSQL is not yet the authoritative PPLA application database. Complete and verify the PostgreSQL runtime adapter and RLS/session integration before production commissioning.'
    );
    if (!process.env.PPLA_SESSION_SECRET || process.env.PPLA_SESSION_SECRET.trim().length < 24) {
      throw new Error('PPLA_SESSION_SECRET must be configured with at least 24 characters before production startup.');
    }
    if (!process.env.PPLA_BACKUP_ENCRYPTION_KEY || process.env.PPLA_BACKUP_ENCRYPTION_KEY.trim().length < 24) {
      warnings.push('PPLA_BACKUP_ENCRYPTION_KEY is missing; encrypted full custodian backups will reject creation until configured.');
    }
    if (!process.env.PPLA_ADMIN_PASSCODE || process.env.PPLA_ADMIN_PASSCODE.trim().length < 12) {
      warnings.push('PPLA_ADMIN_PASSCODE is missing or short; first-run commissioning requires a strong passcode in production.');
    }
  }
  return { warnings };
}

export function createApp() {
  // Initialize SQLite relational schema & authoritative institutional catalogs
  getDb();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const isProd = process.env.NODE_ENV === 'production';

  // Production security headers (omit X-Frame-Options to remain compatible with preview iframe embedding)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' https:",
        "object-src 'none'",
        "base-uri 'self'",
      ].join('; ')
    );
    if (isProd && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Strict CORS allowlist for cross-origin API deployments (e.g., GitHub Pages frontend -> Cloud API)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const allowedOrigins = parseAllowedOrigins();
      const sameHost =
        origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
      const isAllowed = sameHost || allowedOrigins.includes(origin);
      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, Idempotency-Key, X-Requested-With'
        );
        res.setHeader('Access-Control-Max-Age', '600');
      } else {
        res.status(403).json({ error: 'Origin is not permitted by PPLA CORS allowlist.' });
        return;
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  const apiRouter = express.Router();
  apiRouter.use(attachSessionUser);

  // Liveness health probe
  apiRouter.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'PPLA Institutional Platform API',
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe with live database integrity & PostgreSQL pool verification
  apiRouter.get('/ready', async (_req, res) => {
    try {
      const dbHealth = await getDatabaseHealth();
      const sqliteOk = dbHealth.sqliteIntegrity === 'ok';
      const postgresOk = !dbHealth.postgresConfigured || dbHealth.postgresConnected;
      // PostgreSQL is currently probed for connectivity only; application CRUD still uses SQLite.
      // Never advertise production readiness until PostgreSQL is the authoritative runtime adapter.
      const productionDatabaseReady = !isProd || dbHealth.engine === 'postgresql-authoritative';
      const ready = sqliteOk && postgresOk && productionDatabaseReady;
      res.status(ready ? 200 : 503).json({
        ready,
        service: 'PPLA Institutional Platform API',
        database: {
          engine: dbHealth.engine,
          sqliteIntegrity: dbHealth.sqliteIntegrity,
          postgresConfigured: dbHealth.postgresConfigured,
          postgresConnected: dbHealth.postgresConnected,
          productionDatabaseReady,
          appliedMigrationsCount: dbHealth.appliedMigrations.length,
        },
        checkedAt: dbHealth.checkedAt,
      });
    } catch {
      res.status(503).json({ ready: false, error: 'Database readiness check failed.' });
    }
  });

  // Mount all 6 PPLA institutional backend modules
  apiRouter.use(authAndPublicRouter);
  apiRouter.use(membershipRouter);
  apiRouter.use(genealogyAndHeritageRouter);
  apiRouter.use(governanceAndElectionsRouter);
  apiRouter.use(financeCommunityAdminRouter);

  // Unknown API route fallback
  apiRouter.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use('/api', apiRouter);

  // Centralized error handling middleware (never leaks stack traces to clients)
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request payload.' });
      return;
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload exceeds the maximum allowed size.' });
      return;
    }
    console.error('[PPLA API Error]', err?.message || err);
    res.status(err?.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500).json({
      error: 'An unexpected institutional service error occurred.',
    });
  });

  return app;
}

async function startServer() {
  const { warnings } = validateProductionConfig();
  for (const w of warnings) {
    console.warn(`[PPLA Startup Warning] ${w}`);
  }

  const app = createApp();
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PPLA Institutional Platform running at http://localhost:${PORT}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[PPLA] Received ${signal}; closing HTTP server and database connections...`);
    server.close(async () => {
      await closeDatabaseConnections();
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

// Only start listening when executed directly (not when imported by automated tests)
const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start PPLA server:', err);
    process.exit(1);
  });
}
