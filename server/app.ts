import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { GeminiClient } from './ai/gemini.js';
import type { Database } from './db/database.js';
import { apiErrorHandler, apiNotFound } from './http.js';
import type { Logger } from './logger.js';
import { adminRouter } from './routes/admin.js';
import { filesRouter } from './routes/files.js';
import { apiRouter } from './routes/index.js';
import { seoRouter } from './routes/seo.js';
import { securityHeaders } from './security.js';
import type { FileStorage } from './storage/fileStorage.js';
import './types.js';

export interface AppOptions {
  maxUploadBytes: number;
  /** Public base URL without trailing slash, for canonical links and the sitemap. */
  siteUrl: string;
  /** Production: secure cookies and a strict Content-Security-Policy. */
  production: boolean;
  trustProxy: boolean;
}

/** Shared services handed to every route. */
export interface AppContext {
  db: Database;
  ai: GeminiClient | null;
  logger: Logger;
  storage: FileStorage;
  options: AppOptions;
}

/**
 * Builds the Express app: API, file downloads, robots.txt and sitemap. The
 * React app is attached afterwards (see frontend.ts), so tests can exercise
 * the server on its own.
 */
export function createApp(ctx: AppContext): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', ctx.options.trustProxy);
  app.use(securityHeaders(ctx.options.production));

  app.use('/api', express.json({ limit: '1mb' }), cookieParser());
  app.use('/api/v1/admin', adminRouter(ctx));
  app.use('/api/v1', apiRouter(ctx));
  app.use('/api', apiNotFound);
  app.use('/api', apiErrorHandler(ctx.logger));

  app.use('/files', cookieParser(), filesRouter(ctx));
  app.use(seoRouter(ctx));

  return app;
}
