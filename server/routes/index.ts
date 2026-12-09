import { Router, type RequestHandler } from 'express';
import type { AppContext } from '../app.js';
import { HttpError, asyncHandler, notFound, parse } from '../http.js';
import { createRateLimiter } from '../rateLimit.js';
import { getCourseBySlug, getHomeData, getLevel, search } from '../services/catalog.js';
import { createReport } from '../services/reports.js';
import { getSettings } from '../services/settings.js';
import { levelParam, reportInput, searchQuery } from '../validation.js';
import { healthRouter } from './health.js';

/** Public API mounted under /api/v1. Everything here is read-only except reports. */
export function apiRouter(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  const reportLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8 });

  // Public data changes rarely; a short cache keeps pages snappy on slow connections.
  const shortCache: RequestHandler = (_req, res, next) => {
    res.set('Cache-Control', 'public, max-age=30');
    next();
  };

  router.use('/health', healthRouter(ctx));

  router.get(
    '/site',
    shortCache,
    asyncHandler(async (_req, res) => {
      res.json(await getSettings(db));
    }),
  );

  router.get(
    '/home',
    shortCache,
    asyncHandler(async (_req, res) => {
      res.json(await getHomeData(db));
    }),
  );

  router.get(
    '/levels/:level',
    shortCache,
    asyncHandler(async (req, res) => {
      const level = parse(levelParam, req.params.level);
      res.json(await getLevel(db, level));
    }),
  );

  router.get(
    '/courses/:slug',
    shortCache,
    asyncHandler(async (req, res) => {
      const course = await getCourseBySlug(db, String(req.params.slug).toLowerCase());
      if (!course) throw notFound('We could not find that course. It may have been renamed or removed.');
      res.json(course);
    }),
  );

  router.get(
    '/search',
    asyncHandler(async (req, res) => {
      const { q, level } = parse(searchQuery, req.query);
      res.set('Cache-Control', 'no-store');
      res.json(await search(db, q, level));
    }),
  );

  router.post(
    '/reports',
    asyncHandler(async (req, res) => {
      const limit = reportLimiter.hit(req.ip ?? 'unknown');
      if (!limit.allowed) {
        res.set('Retry-After', String(limit.retryAfterSeconds));
        throw new HttpError(429, 'rate_limited', 'You have sent several reports recently. Please try again later.');
      }
      const input = parse(reportInput, req.body);
      // Bots fill in the hidden "website" field. Pretend it worked and drop it.
      if (input.website) {
        res.status(201).json({ ok: true });
        return;
      }
      await createReport(db, input);
      res.status(201).json({ ok: true });
    }),
  );

  return router;
}
