import type { Queryable } from './database.js';

export const GEOPHYSICS_DEPARTMENT = {
  slug: 'geophysics',
  name: 'Department of Geophysics',
} as const;

/**
 * Inserts the baseline data the app expects to exist. Safe to run on every
 * startup: existing rows are left untouched. Returns true if anything was added.
 */
export async function seedBaseline(db: Queryable): Promise<boolean> {
  const inserted = await db.query<{ id: string }>(
    `INSERT INTO departments (slug, name)
     VALUES ($1, $2)
     ON CONFLICT (slug) DO NOTHING
     RETURNING id`,
    [GEOPHYSICS_DEPARTMENT.slug, GEOPHYSICS_DEPARTMENT.name],
  );
  return inserted.length > 0;
}
