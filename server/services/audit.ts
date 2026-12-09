import type { Queryable } from '../db/database.js';

/** Records an admin or system action in audit_logs. */
export async function audit(
  db: Queryable,
  actorId: string | null,
  action: string,
  target: { type: string; id: string } | null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, metadata) VALUES ($1, $2, $3, $4, $5)`,
    [actorId, action, target?.type ?? null, target?.id ?? null, JSON.stringify(metadata)],
  );
}
