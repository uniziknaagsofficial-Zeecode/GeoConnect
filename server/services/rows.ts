// Row → API shape mappers shared by the services. node-postgres and PGlite both
// return timestamps as Date objects and int2/int4 as numbers.
import type { CourseRef, CourseSummary, Level, Material, MaterialKind, Semester } from '../../shared/types.js';

export const iso = (value: Date | string): string => (value instanceof Date ? value : new Date(value)).toISOString();

export const materialUrls = (id: string) => ({
  viewUrl: `/files/${id}/view`,
  downloadUrl: `/files/${id}/download`,
});

/** Columns for a material joined to its course. Use with `FROM materials m JOIN courses c ON c.id = m.course_id`. */
export const MATERIAL_COLUMNS = `
  m.id, m.title, m.kind, m.file_name, m.size_bytes::float8 AS size_bytes, m.page_count,
  m.download_count, m.view_count, m.created_at, m.updated_at,
  c.slug AS course_slug, c.code AS course_code, c.title AS course_title, c.level AS course_level`;

export interface MaterialRow {
  id: string;
  title: string;
  kind: MaterialKind;
  file_name: string;
  size_bytes: number;
  page_count: number | null;
  download_count: number;
  view_count: number;
  created_at: Date;
  updated_at: Date;
  course_slug: string;
  course_code: string;
  course_title: string;
  course_level: Level;
}

export function toMaterial(row: MaterialRow): Material {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    fileName: row.file_name,
    sizeBytes: Number(row.size_bytes),
    pageCount: row.page_count,
    downloadCount: row.download_count,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    ...materialUrls(row.id),
    course: { slug: row.course_slug, code: row.course_code, title: row.course_title, level: row.course_level },
  };
}

/** Columns for a course with its material count. Use with `FROM courses c`. */
export const COURSE_COLUMNS = `
  c.id, c.slug, c.code, c.title, c.level, c.semester, c.description, c.created_at, c.updated_at,
  (SELECT count(*)::int FROM materials m WHERE m.course_id = c.id) AS material_count`;

export interface CourseRow {
  id: string;
  slug: string;
  code: string;
  title: string;
  level: Level;
  semester: Semester | null;
  description: string | null;
  created_at: Date;
  updated_at: Date;
  material_count: number;
}

export function toCourseSummary(row: CourseRow): CourseSummary {
  return {
    id: row.id,
    slug: row.slug,
    code: row.code,
    title: row.title,
    level: row.level,
    semester: row.semester,
    description: row.description,
    materialCount: row.material_count,
    updatedAt: iso(row.updated_at),
  };
}

export const toCourseRef = (row: Pick<CourseRow, 'slug' | 'code' | 'title' | 'level'>): CourseRef => ({
  slug: row.slug,
  code: row.code,
  title: row.title,
  level: row.level,
});

/** Escapes % and _ so user input is matched literally inside LIKE patterns. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
