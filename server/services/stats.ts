import type { AdminStats, Level } from '../../shared/types.js';
import type { Queryable } from '../db/database.js';

export async function getAdminStats(db: Queryable): Promise<AdminStats> {
  const [totals] = await db.query<{
    courses: number;
    materials: number;
    downloads: number;
    views: number;
    open_reports: number;
    downloads_30: number;
    views_30: number;
  }>(
    `SELECT (SELECT count(*)::int FROM courses) AS courses,
            (SELECT count(*)::int FROM materials) AS materials,
            (SELECT coalesce(sum(download_count), 0)::int FROM materials) AS downloads,
            (SELECT coalesce(sum(view_count), 0)::int FROM materials) AS views,
            (SELECT count(*)::int FROM reports WHERE status = 'open') AS open_reports,
            (SELECT count(*)::int FROM material_events
               WHERE kind = 'download' AND created_at >= current_date - 29) AS downloads_30,
            (SELECT count(*)::int FROM material_events
               WHERE kind = 'view' AND created_at >= current_date - 29) AS views_30`,
  );

  const daily = await db.query<{ date: string; downloads: number; views: number }>(
    `SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
            count(e.id) FILTER (WHERE e.kind = 'download')::int AS downloads,
            count(e.id) FILTER (WHERE e.kind = 'view')::int AS views
     FROM generate_series(current_date - 29, current_date, interval '1 day') AS d(day)
     LEFT JOIN material_events e ON e.created_at >= d.day AND e.created_at < d.day + interval '1 day'
     GROUP BY d.day
     ORDER BY d.day`,
  );

  const byLevel = await db.query<{ level: Level; courses: number; materials: number; downloads: number }>(
    `SELECT l.level,
            count(DISTINCT c.id)::int AS courses,
            count(m.id)::int AS materials,
            coalesce(sum(m.download_count), 0)::int AS downloads
     FROM (VALUES (100), (200), (300), (400)) AS l(level)
     LEFT JOIN courses c ON c.level = l.level
     LEFT JOIN materials m ON m.course_id = c.id
     GROUP BY l.level
     ORDER BY l.level`,
  );

  const top = await db.query<{
    id: string;
    title: string;
    course_id: string;
    downloads: number;
    views: number;
    slug: string;
    code: string;
    course_title: string;
    level: Level;
  }>(
    `SELECT m.id, m.title, m.course_id, m.download_count AS downloads, m.view_count AS views,
            c.slug, c.code, c.title AS course_title, c.level
     FROM materials m JOIN courses c ON c.id = m.course_id
     WHERE m.download_count > 0 OR m.view_count > 0
     ORDER BY m.download_count DESC, m.view_count DESC, m.title
     LIMIT 8`,
  );

  return {
    totals: {
      courses: totals?.courses ?? 0,
      materials: totals?.materials ?? 0,
      downloads: totals?.downloads ?? 0,
      views: totals?.views ?? 0,
      openReports: totals?.open_reports ?? 0,
    },
    last30Days: { downloads: totals?.downloads_30 ?? 0, views: totals?.views_30 ?? 0 },
    daily,
    byLevel,
    topMaterials: top.map((row) => ({
      id: row.id,
      title: row.title,
      courseId: row.course_id,
      downloads: row.downloads,
      views: row.views,
      course: { slug: row.slug, code: row.code, title: row.course_title, level: row.level },
    })),
  };
}
