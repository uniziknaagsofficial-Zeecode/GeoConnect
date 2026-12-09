// Admin course management.
import { courseSlug, type AdminCourse, type AdminCourseDetail, type Level } from '../../shared/types.js';
import type { Database, Queryable } from '../db/database.js';
import { GEOPHYSICS_DEPARTMENT } from '../db/seed.js';
import { HttpError, notFound } from '../http.js';
import type { CourseInput } from '../validation.js';
import { audit } from './audit.js';
import {
  COURSE_COLUMNS,
  MATERIAL_COLUMNS,
  iso,
  likePattern,
  toCourseSummary,
  toMaterial,
  type CourseRow,
  type MaterialRow,
} from './rows.js';

type AdminCourseRow = CourseRow & { download_count: number };

const ADMIN_COURSE_COLUMNS = `${COURSE_COLUMNS},
  (SELECT coalesce(sum(m.download_count), 0)::int FROM materials m WHERE m.course_id = c.id) AS download_count`;

function toAdminCourse(row: AdminCourseRow): AdminCourse {
  return { ...toCourseSummary(row), downloadCount: row.download_count, createdAt: iso(row.created_at) };
}

export async function listCourses(
  db: Queryable,
  filter: { level?: Level | null; q?: string } = {},
): Promise<AdminCourse[]> {
  const q = filter.q?.trim() ?? '';
  const rows = await db.query<AdminCourseRow>(
    `SELECT ${ADMIN_COURSE_COLUMNS}
     FROM courses c
     WHERE ($1::int IS NULL OR c.level = $1::int)
       AND ($2 = '' OR c.title ILIKE $3 OR upper(replace(c.code, ' ', '')) LIKE '%' || $4 || '%')
     ORDER BY c.level, c.code`,
    [filter.level ?? null, q, likePattern(q), q.toUpperCase().replace(/[^A-Z0-9]/g, '')],
  );
  return rows.map(toAdminCourse);
}

export async function getAdminCourse(db: Queryable, id: string): Promise<AdminCourseDetail> {
  const [row] = await db.query<AdminCourseRow>(`SELECT ${ADMIN_COURSE_COLUMNS} FROM courses c WHERE c.id = $1`, [id]);
  if (!row) throw notFound('That course no longer exists.');
  const materials = await db.query<MaterialRow>(
    `SELECT ${MATERIAL_COLUMNS}
     FROM materials m JOIN courses c ON c.id = m.course_id
     WHERE m.course_id = $1
     ORDER BY m.created_at DESC, m.id`,
    [id],
  );
  return {
    ...toAdminCourse(row),
    materials: materials.map((m) => ({ ...toMaterial(m), viewCount: m.view_count })),
  };
}

async function assertCodeFree(db: Queryable, slug: string, exceptId: string | null): Promise<void> {
  const clash = await db.query<{ code: string }>(
    'SELECT code FROM courses WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid)',
    [slug, exceptId],
  );
  if (clash[0]) {
    throw new HttpError(409, 'duplicate_course', `${clash[0].code} already exists.`, {
      code: `${clash[0].code} already exists.`,
    });
  }
}

export async function createCourse(db: Database, input: CourseInput, actorId: string): Promise<AdminCourse> {
  const slug = courseSlug(input.code);
  return db.transaction(async (tx) => {
    await assertCodeFree(tx, slug, null);
    const [created] = await tx.query<{ id: string }>(
      `INSERT INTO courses (department_id, code, slug, title, description, level, semester)
       VALUES ((SELECT id FROM departments WHERE slug = $1), $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [GEOPHYSICS_DEPARTMENT.slug, input.code, slug, input.title, input.description, input.level, input.semester],
    );
    if (!created) throw new Error('Course insert returned no row.');
    await audit(tx, actorId, 'course.created', { type: 'course', id: created.id }, { code: input.code });
    const [row] = await tx.query<AdminCourseRow>(`SELECT ${ADMIN_COURSE_COLUMNS} FROM courses c WHERE c.id = $1`, [
      created.id,
    ]);
    return toAdminCourse(row!);
  });
}

export async function updateCourse(
  db: Database,
  id: string,
  input: CourseInput,
  actorId: string,
): Promise<AdminCourse> {
  const slug = courseSlug(input.code);
  return db.transaction(async (tx) => {
    await assertCodeFree(tx, slug, id);
    const updated = await tx.query<{ id: string }>(
      `UPDATE courses
       SET code = $2, slug = $3, title = $4, description = $5, level = $6, semester = $7, updated_at = now()
       WHERE id = $1
       RETURNING id`,
      [id, input.code, slug, input.title, input.description, input.level, input.semester],
    );
    if (!updated[0]) throw notFound('That course no longer exists.');
    await audit(tx, actorId, 'course.updated', { type: 'course', id }, { code: input.code });
    const [row] = await tx.query<AdminCourseRow>(`SELECT ${ADMIN_COURSE_COLUMNS} FROM courses c WHERE c.id = $1`, [id]);
    return toAdminCourse(row!);
  });
}

/** Deletes a course and its materials. Returns the storage keys of the deleted files. */
export async function deleteCourse(db: Database, id: string, actorId: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    const files = await tx.query<{ storage_key: string }>('SELECT storage_key FROM materials WHERE course_id = $1', [
      id,
    ]);
    const deleted = await tx.query<{ code: string }>('DELETE FROM courses WHERE id = $1 RETURNING code', [id]);
    if (!deleted[0]) throw notFound('That course no longer exists.');
    await audit(
      tx,
      actorId,
      'course.deleted',
      { type: 'course', id },
      { code: deleted[0].code, materialsDeleted: files.length },
    );
    return files.map((file) => file.storage_key);
  });
}
