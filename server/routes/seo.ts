import { Router } from 'express';
import type { AppContext } from '../app.js';
import { asyncHandler, escapeHtml } from '../http.js';
import { SITEMAP_STATIC_PATHS } from '../seo.js';
import { listCourseSlugs } from '../services/catalog.js';

export function seoRouter(ctx: AppContext): Router {
  const router = Router();
  const base = ctx.options.siteUrl;

  router.get('/robots.txt', (_req, res) => {
    res
      .type('text/plain')
      .set('Cache-Control', 'public, max-age=3600')
      .send(['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /files/', '', `Sitemap: ${base}/sitemap.xml`, ''].join('\n'));
  });

  router.get(
    '/sitemap.xml',
    asyncHandler(async (_req, res) => {
      const courses = await listCourseSlugs(ctx.db);
      const urls = [
        ...SITEMAP_STATIC_PATHS.map((path) => `  <url><loc>${escapeHtml(base + path)}</loc></url>`),
        ...courses.map(
          (course) =>
            `  <url><loc>${escapeHtml(`${base}/courses/${course.slug}`)}</loc><lastmod>${course.updatedAt
              .toISOString()
              .slice(0, 10)}</lastmod></url>`,
        ),
      ];
      res
        .type('application/xml')
        .set('Cache-Control', 'public, max-age=600')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
        );
    }),
  );

  return router;
}
