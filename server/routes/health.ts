import { Router } from 'express';
import type { HealthResponse } from '../../shared/types.js';
import type { AppContext } from '../app.js';
import { asyncHandler } from '../http.js';

export function healthRouter(ctx: AppContext): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      let database: HealthResponse['checks']['database'] = 'up';
      try {
        await ctx.db.query('SELECT 1');
      } catch (error) {
        database = 'down';
        ctx.logger.error('Health check: database query failed', error);
      }

      const body: HealthResponse = {
        status: database === 'up' ? 'ok' : 'degraded',
        checks: {
          database,
          ai: ctx.ai ? 'configured' : 'not_configured',
        },
        time: new Date().toISOString(),
      };
      res.set('Cache-Control', 'no-store');
      res.status(database === 'up' ? 200 : 503).json(body);
    }),
  );

  return router;
}
