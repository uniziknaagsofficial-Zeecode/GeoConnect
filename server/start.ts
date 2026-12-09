import { createServer } from 'node:http';
import path from 'node:path';
import { createGeminiClient } from './ai/gemini.js';
import { createApp, type AppContext } from './app.js';
import { provisionSuperAdmin } from './bootstrap/superAdmin.js';
import { type Config, loadConfig, loadEnvFiles, siteUrl } from './config.js';
import { deleteExpiredSessions } from './services/auth.js';
import { createLocalFileStorage, prepareFileStorage } from './storage/fileStorage.js';
import type { Database } from './db/database.js';
import { runMigrations } from './db/migrate.js';
import { createPostgresDatabase, redactConnectionString } from './db/postgres.js';
import { seedBaseline } from './db/seed.js';
import { attachStaticClient, attachViteDevServer } from './frontend.js';
import { consoleLogger as logger } from './logger.js';

export interface StartOptions {
  /** 'vite' for development with hot reload, 'static' for the production build. */
  frontend: 'vite' | 'static';
}

function fail(message: string, error?: unknown): never {
  logger.error(message, error);
  process.exit(1);
}

/** One-line reason for a connection failure. Node reports refused connections as an AggregateError with no message. */
function describeError(error: unknown): string {
  if (error instanceof AggregateError && error.errors.length > 0) {
    return [...new Set(error.errors.map(describeError))].join('; ');
  }
  if (error instanceof Error) {
    const code = (error as NodeJS.ErrnoException).code;
    return error.message || code || error.name;
  }
  return String(error);
}

async function connect(config: Config): Promise<Database> {
  const db = createPostgresDatabase(config.DATABASE_URL, logger);
  try {
    await db.query('SELECT 1');
    return db;
  } catch (error) {
    await db.close().catch(() => {});
    fail(
      `Could not connect to PostgreSQL at ${redactConnectionString(config.DATABASE_URL)} (${describeError(error)}).\n` +
        '  Is the database running? With Docker: npm run docker:up\n' +
        '  Otherwise, point DATABASE_URL in .env.local at your PostgreSQL server.',
    );
  }
}

/** Startup tasks the README promises: migrate, seed, then provision the Super Admin. */
async function prepareDatabase(db: Database, config: Config): Promise<void> {
  const applied = await runMigrations(db);
  if (applied.length > 0) logger.info(`Applied migrations: ${applied.join(', ')}`);

  if (await seedBaseline(db)) logger.info('Seeded baseline Geophysics department data');
  await deleteExpiredSessions(db);

  const admin = await provisionSuperAdmin(db, {
    email: config.ADMIN_EMAIL,
    name: config.ADMIN_NAME,
    password: config.ADMIN_PASSWORD,
    nodeEnv: config.NODE_ENV,
  });
  if (admin.status === 'created') {
    logger.info(`Created Super Admin account: ${admin.email}`);
    if (admin.generatedPassword) {
      logger.warn(
        `Generated development password for ${admin.email}: ${admin.generatedPassword}\n` +
          '  It is shown only this once. To choose your own, set ADMIN_PASSWORD in .env.local before first startup.',
      );
    }
  }
}

export async function start(options: StartOptions): Promise<void> {
  const envFiles = loadEnvFiles();
  if (envFiles.length > 0) logger.info(`Loaded ${envFiles.join(', ')}`);

  let config: Config;
  try {
    config = loadConfig();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  const db = await connect(config);
  try {
    await prepareDatabase(db, config);
  } catch (error) {
    await db.close().catch(() => {});
    fail('Database setup failed', error);
  }

  const storage = createLocalFileStorage(path.resolve(config.UPLOAD_DIR));
  await prepareFileStorage(storage);
  logger.info(`Storing uploaded PDFs in ${path.resolve(config.UPLOAD_DIR)}`);

  const ctx: AppContext = {
    db,
    ai: createGeminiClient(config.GEMINI_API_KEY),
    logger,
    storage,
    options: {
      maxUploadBytes: config.MAX_UPLOAD_MB * 1024 * 1024,
      siteUrl: siteUrl(config),
      production: config.NODE_ENV === 'production',
      trustProxy: config.TRUST_PROXY,
    },
  };
  const app = createApp(ctx);
  const httpServer = createServer(app);

  let stopVite: (() => Promise<void>) | undefined;
  if (options.frontend === 'vite') {
    stopVite = await attachViteDevServer(ctx, app, httpServer);
  } else {
    attachStaticClient(ctx, app);
  }

  httpServer.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') fail(`Port ${config.PORT} is already in use. Set PORT in .env.local.`);
    fail('HTTP server error', error);
  });

  httpServer.listen(config.PORT, () => {
    logger.info(`GeoConnect (${config.NODE_ENV}) running at http://localhost:${config.PORT}`);
    if (!config.GEMINI_API_KEY) logger.info('GEMINI_API_KEY not set: AI features are off');
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down`);
    httpServer.close();
    httpServer.closeAllConnections();
    await stopVite?.().catch(() => {});
    await db.close().catch(() => {});
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}
