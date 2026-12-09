import type { Report, ReportKind, ReportStatus } from '../../shared/types.js';
import type { Database, Queryable } from '../db/database.js';
import { notFound } from '../http.js';
import { audit } from './audit.js';
import { iso } from './rows.js';

export interface NewReport {
  kind: ReportKind;
  courseCode: string | null;
  materialId: string | null;
  message: string;
  name: string | null;
  email: string | null;
}

export async function createReport(db: Queryable, input: NewReport): Promise<{ id: string }> {
  // Ignore a material id that doesn't exist rather than failing the whole report.
  const [created] = await db.query<{ id: string }>(
    `INSERT INTO reports (kind, course_code, material_id, message, reporter_name, reporter_email)
     VALUES ($1, $2, (SELECT id FROM materials WHERE id = $3::uuid), $4, $5, $6)
     RETURNING id`,
    [input.kind, input.courseCode, input.materialId, input.message, input.name, input.email],
  );
  if (!created) throw new Error('Report insert returned no row.');
  return created;
}

interface ReportRow {
  id: string;
  kind: ReportKind;
  course_code: string | null;
  message: string;
  reporter_name: string | null;
  reporter_email: string | null;
  status: ReportStatus;
  created_at: Date;
  resolved_at: Date | null;
  material_id: string | null;
  material_title: string | null;
  course_slug: string | null;
  course_title: string | null;
  material_course_code: string | null;
  course_level: 100 | 200 | 300 | 400 | null;
}

export async function listReports(db: Queryable, status: ReportStatus | null): Promise<Report[]> {
  const rows = await db.query<ReportRow>(
    `SELECT r.id, r.kind, r.course_code, r.message, r.reporter_name, r.reporter_email, r.status,
            r.created_at, r.resolved_at,
            m.id AS material_id, m.title AS material_title,
            c.slug AS course_slug, c.title AS course_title, c.code AS material_course_code, c.level AS course_level
     FROM reports r
     LEFT JOIN materials m ON m.id = r.material_id
     LEFT JOIN courses c ON c.id = m.course_id
     WHERE ($1::text IS NULL OR r.status = $1::text)
     ORDER BY r.status = 'open' DESC, r.created_at DESC
     LIMIT 200`,
    [status],
  );
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    courseCode: row.course_code,
    material:
      row.material_id && row.material_title && row.course_slug
        ? {
            id: row.material_id,
            title: row.material_title,
            course: {
              slug: row.course_slug,
              code: row.material_course_code ?? '',
              title: row.course_title ?? '',
              level: row.course_level ?? 100,
            },
          }
        : null,
    message: row.message,
    reporterName: row.reporter_name,
    reporterEmail: row.reporter_email,
    status: row.status,
    createdAt: iso(row.created_at),
    resolvedAt: row.resolved_at ? iso(row.resolved_at) : null,
  }));
}

export async function setReportStatus(db: Database, id: string, status: ReportStatus, actorId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const updated = await tx.query(
      `UPDATE reports
       SET status = $2,
           resolved_at = CASE WHEN $2 = 'resolved' THEN now() ELSE NULL END,
           resolved_by = CASE WHEN $2 = 'resolved' THEN $3::uuid ELSE NULL END
       WHERE id = $1
       RETURNING id`,
      [id, status, actorId],
    );
    if (!updated[0]) throw notFound('That report no longer exists.');
    await audit(tx, actorId, `report.${status}`, { type: 'report', id });
  });
}
