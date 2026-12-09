// Read-only queries behind the public pages: home, level, course and search.
import {
  type CourseDetail,
  type HomeData,
  type Level,
  type LevelData,
  type SearchResults,
} from '../../shared/types.js';
import type { Queryable } from '../db/database.js';
import {
  COURSE_COLUMNS,
  MATERIAL_COLUMNS,
  likePattern,
  toCourseSummary,
  toMaterial,
  type CourseRow,
  type MaterialRow,
} from './rows.js';

export async function getHomeData(db: Queryable, recentLimit = 8): Promise<HomeData> {
  const levelRows = await db.query<{ level: Level; course_count: number; material_count: number }>(
    `SELECT l.level,
            count(DISTINCT c.id)::int AS course_count,
            count(m.id)::int AS material_count
     FROM (VALUES (100), (200), (300), (400)) AS l(level)
     LEFT JOIN courses c ON c.level = l.level
     LEFT JOIN materials m ON m.course_id = c.id
     GROUP BY l.level
     ORDER BY l.level`,
  );

  const [totals] = await db.query<{ courses: number; materials: number; downloads: number }>(
    `SELECT (SELECT count(*)::int FROM courses) AS courses,
            (SELECT count(*)::int FROM materials) AS materials,
            (SELECT coalesce(sum(download_count), 0)::int FROM materials) AS downloads`,
  );

  const recent = await db.query<MaterialRow>(
    `SELECT ${MATERIAL_COLUMNS}
     FROM materials m JOIN courses c ON c.id = m.course_id
     ORDER BY m.created_at DESC, m.id
     LIMIT $1`,
    [recentLimit],
  );

  return {
    levels: levelRows.map((row) => ({
      level: row.level,
      courseCount: row.course_count,
      materialCount: row.material_count,
    })),
    totals: totals ?? { courses: 0, materials: 0, downloads: 0 },
    recent: recent.map(toMaterial),
  };
}

export async function getLevel(db: Queryable, level: Level): Promise<LevelData> {
  const rows = await db.query<CourseRow>(
    `SELECT ${COURSE_COLUMNS}
     FROM courses c
     WHERE c.level = $1
     ORDER BY c.semester NULLS LAST, c.code`,
    [level],
  );
  return { level, courses: rows.map(toCourseSummary) };
}

export async function getCourseBySlug(db: Queryable, slug: string): Promise<CourseDetail | null> {
  const [course] = await db.query<CourseRow>(`SELECT ${COURSE_COLUMNS} FROM courses c WHERE c.slug = $1`, [slug]);
  if (!course) return null;

  const materials = await db.query<MaterialRow>(
    `SELECT ${MATERIAL_COLUMNS}
     FROM materials m JOIN courses c ON c.id = m.course_id
     WHERE m.course_id = $1
     ORDER BY m.created_at DESC, m.id`,
    [course.id],
  );
  return { ...toCourseSummary(course), materials: materials.map(toMaterial) };
}

/** All course slugs with their last change, for the sitemap. */
export async function listCourseSlugs(db: Queryable): Promise<{ slug: string; updatedAt: Date }[]> {
  const rows = await db.query<{ slug: string; updated_at: Date }>(
    `SELECT c.slug, greatest(c.updated_at, coalesce(max(m.updated_at), c.updated_at)) AS updated_at
     FROM courses c LEFT JOIN materials m ON m.course_id = c.id
     GROUP BY c.id
     ORDER BY c.level, c.code`,
  );
  return rows.map((row) => ({ slug: row.slug, updatedAt: row.updated_at }));
}

const SEARCH_LIMIT = 40;

/**
 * Finds courses and materials. Matches course codes with or without the space
 * ("gph101" finds GPH 101), titles and descriptions by substring, and whole
 * words anywhere via PostgreSQL full-text search. With an empty query and a
 * level, lists that level's courses.
 */
export async function search(db: Queryable, query: string, level: Level | null): Promise<SearchResults> {
  const term = query.trim();
  if (!term) {
    const courses = level ? (await getLevel(db, level)).courses : [];
    return { query: term, level, courses, materials: [] };
  }

  const code = term.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const like = likePattern(term);
  const params = [term, code, like, level];

  const courseRows = await db.query<CourseRow & { rank: number }>(
    `SELECT ${COURSE_COLUMNS},
            CASE
              WHEN $2 <> '' AND upper(replace(c.code, ' ', '')) = $2 THEN 0
              WHEN $2 <> '' AND upper(replace(c.code, ' ', '')) LIKE $2 || '%' THEN 1
              WHEN c.title ILIKE $3 THEN 2
              ELSE 3
            END AS rank
     FROM courses c
     WHERE ($4::int IS NULL OR c.level = $4::int)
       AND (
         ($2 <> '' AND upper(replace(c.code, ' ', '')) LIKE '%' || $2 || '%')
         OR c.title ILIKE $3
         OR coalesce(c.description, '') ILIKE $3
         OR to_tsvector('english', c.title || ' ' || coalesce(c.description, ''))
              @@ websearch_to_tsquery('english', $1)
       )
     ORDER BY rank, c.level, c.code
     LIMIT ${SEARCH_LIMIT}`,
    params,
  );

  const materialRows = await db.query<MaterialRow>(
    `SELECT ${MATERIAL_COLUMNS}
     FROM materials m JOIN courses c ON c.id = m.course_id
     WHERE ($4::int IS NULL OR c.level = $4::int)
       AND (
         m.title ILIKE $3
         OR m.file_name ILIKE $3
         OR ($2 <> '' AND upper(replace(c.code, ' ', '')) LIKE '%' || $2 || '%')
         OR c.title ILIKE $3
         OR to_tsvector('english', m.title || ' ' || c.title) @@ websearch_to_tsquery('english', $1)
       )
     ORDER BY (m.title ILIKE $3) DESC, m.created_at DESC
     LIMIT ${SEARCH_LIMIT}`,
    params,
  );

  return {
    query: term,
    level,
    courses: courseRows.map(toCourseSummary),
    materials: materialRows.map(toMaterial),
  };
}
