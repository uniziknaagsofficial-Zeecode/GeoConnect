import { PGlite } from '@electric-sql/pglite';
import type { Database, Queryable } from '../../server/db/database.js';
import { runMigrations } from '../../server/db/migrate.js';
import { seedBaseline } from '../../server/db/seed.js';

interface PgliteLike {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec(sql: string): Promise<unknown>;
}

function wrap(client: PgliteLike): Queryable {
  return {
    async query<T>(text: string, params?: unknown[]): Promise<T[]> {
      const result = await client.query(text, params);
      return result.rows as T[];
    },
    async exec(sql: string): Promise<void> {
      await client.exec(sql);
    },
  };
}

/** A fresh, empty in-memory PostgreSQL database (PGlite) behind the app's Database interface. */
export async function createTestDatabase(): Promise<Database> {
  const pglite = await PGlite.create();
  return {
    ...wrap(pglite),
    transaction: (fn) => pglite.transaction((tx) => fn(wrap(tx))),
    close: () => pglite.close(),
  };
}

/** A test database with migrations and baseline seed data applied. */
export async function createMigratedTestDatabase(): Promise<Database> {
  const db = await createTestDatabase();
  await runMigrations(db);
  await seedBaseline(db);
  return db;
}
