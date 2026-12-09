import { afterEach, describe, expect, it } from 'vitest';
import { verifyPassword } from '../server/auth/password.js';
import { provisionSuperAdmin, setSuperAdminCredentials, type SuperAdminOptions } from '../server/bootstrap/superAdmin.js';
import type { Database } from '../server/db/database.js';
import { runMigrations } from '../server/db/migrate.js';
import { migrations } from '../server/db/migrations/index.js';
import { GEOPHYSICS_DEPARTMENT, seedBaseline } from '../server/db/seed.js';
import { createMigratedTestDatabase, createTestDatabase } from './helpers/testDatabase.js';

let db: Database | undefined;
afterEach(async () => {
  await db?.close();
  db = undefined;
});

describe('migrations', () => {
  it('have unique ids listed in order', () => {
    const ids = migrations.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
  });

  it('create the schema on an empty database, then do nothing on a second run', async () => {
    db = await createTestDatabase();

    expect(await runMigrations(db)).toEqual(migrations.map((m) => m.id));
    expect(await runMigrations(db)).toEqual([]);

    const tables = await db.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(tables.map((t) => t.table_name)).toEqual([
      'admin_sessions',
      'audit_logs',
      'courses',
      'departments',
      'material_events',
      'materials',
      'reports',
      'schema_migrations',
      'site_settings',
      'users',
    ]);
  });

  it('enforce case-insensitive unique emails', async () => {
    db = await createMigratedTestDatabase();
    const insert = (email: string) =>
      db!.query(`INSERT INTO users (role, full_name, email, password_hash) VALUES ('student', 'A', $1, 'x')`, [email]);

    await insert('ada@example.com');
    await expect(insert('ADA@example.com')).rejects.toThrow(/users_email_key/);
  });

  it('only allow the Super Admin flag on admins', async () => {
    db = await createMigratedTestDatabase();
    await expect(
      db.query(
        `INSERT INTO users (role, is_super_admin, full_name, email, password_hash)
         VALUES ('student', true, 'A', 'a@example.com', 'x')`,
      ),
    ).rejects.toThrow(/users_super_admin_is_admin/);
  });
});

describe('seedBaseline', () => {
  it('adds the Geophysics department once', async () => {
    db = await createTestDatabase();
    await runMigrations(db);

    expect(await seedBaseline(db)).toBe(true);
    expect(await seedBaseline(db)).toBe(false);

    const departments = await db.query<{ slug: string; name: string }>('SELECT slug, name FROM departments');
    expect(departments).toEqual([GEOPHYSICS_DEPARTMENT]);
  });
});

describe('provisionSuperAdmin', () => {
  const base: SuperAdminOptions = {
    email: 'Admin@GeoConnect.local',
    name: 'Departmental Administrator',
    nodeEnv: 'development',
  };

  it('creates an active Super Admin with the given password, then leaves it alone', async () => {
    db = await createMigratedTestDatabase();

    const first = await provisionSuperAdmin(db, { ...base, password: 'a-long-dev-password' });
    expect(first).toMatchObject({ status: 'created', email: 'admin@geoconnect.local' });
    expect(first).not.toHaveProperty('generatedPassword');

    const [admin] = await db.query<{
      role: string;
      status: string;
      is_super_admin: boolean;
      password_hash: string;
      department_slug: string;
    }>(
      `SELECT u.role, u.status, u.is_super_admin, u.password_hash, d.slug AS department_slug
       FROM users u JOIN departments d ON d.id = u.department_id`,
    );
    expect(admin).toMatchObject({ role: 'admin', status: 'active', is_super_admin: true, department_slug: 'geophysics' });
    expect(await verifyPassword('a-long-dev-password', admin!.password_hash)).toBe(true);

    expect(await provisionSuperAdmin(db, { ...base, password: 'a-different-password' })).toEqual({ status: 'exists' });
    const [{ count }] = (await db.query<{ count: number }>('SELECT count(*)::int AS count FROM users')) as [
      { count: number },
    ];
    expect(count).toBe(1);
  });

  it('writes an audit log entry', async () => {
    db = await createMigratedTestDatabase();
    const result = await provisionSuperAdmin(db, { ...base, password: 'a-long-dev-password' });

    const logs = await db.query<{ action: string; target_id: string; metadata: unknown }>(
      'SELECT action, target_id, metadata FROM audit_logs',
    );
    expect(logs).toEqual([
      {
        action: 'system.super_admin_provisioned',
        target_id: result.status === 'created' ? result.userId : 'missing',
        metadata: { email: 'admin@geoconnect.local' },
      },
    ]);
  });

  it('generates a password in development when none is set', async () => {
    db = await createMigratedTestDatabase();
    const result = await provisionSuperAdmin(db, base);

    expect(result.status).toBe('created');
    const generated = result.status === 'created' ? result.generatedPassword : undefined;
    expect(generated).toBeTruthy();

    const [admin] = await db.query<{ password_hash: string }>('SELECT password_hash FROM users');
    expect(await verifyPassword(generated!, admin!.password_hash)).toBe(true);
  });

  it('refuses to generate a password in production', async () => {
    db = await createMigratedTestDatabase();
    await expect(provisionSuperAdmin(db, { ...base, nodeEnv: 'production' })).rejects.toThrow(/ADMIN_PASSWORD/);
    expect(await db.query('SELECT 1 FROM users')).toEqual([]);
  });

  it('explains the problem when ADMIN_EMAIL belongs to another account', async () => {
    db = await createMigratedTestDatabase();
    await db.query(
      `INSERT INTO users (role, full_name, email, password_hash) VALUES ('lecturer', 'L', 'admin@geoconnect.local', 'x')`,
    );
    await expect(provisionSuperAdmin(db, { ...base, password: 'a-long-dev-password' })).rejects.toThrow(
      /already belongs to another account/,
    );
  });
});

describe('setSuperAdminCredentials (npm run admin:password)', () => {
  const credentials = { email: 'Head@GeoConnect.test', password: 'a-password-i-chose', name: 'Head of Department' };
  const base: SuperAdminOptions = { email: 'admin@geoconnect.local', name: 'Departmental Administrator', nodeEnv: 'development' };

  it('creates the Super Admin when there is none', async () => {
    db = await createMigratedTestDatabase();
    expect(await setSuperAdminCredentials(db, credentials)).toEqual({ status: 'created', email: 'head@geoconnect.test' });

    const [admin] = await db.query<{ is_super_admin: boolean; status: string; password_hash: string }>(
      'SELECT is_super_admin, status, password_hash FROM users',
    );
    expect(admin).toMatchObject({ is_super_admin: true, status: 'active' });
    expect(await verifyPassword('a-password-i-chose', admin!.password_hash)).toBe(true);
  });

  it('replaces the existing Super Admin’s email and password and signs them out', async () => {
    db = await createMigratedTestDatabase();
    const created = await provisionSuperAdmin(db, { ...base, password: 'the-old-password' });
    const userId = created.status === 'created' ? created.userId : '';
    await db.query(
      `INSERT INTO admin_sessions (user_id, token_hash, expires_at) VALUES ($1, 'hash', now() + interval '1 day')`,
      [userId],
    );

    expect(await setSuperAdminCredentials(db, credentials)).toEqual({ status: 'updated', email: 'head@geoconnect.test' });

    const users = await db.query<{ id: string; email: string; password_hash: string }>(
      'SELECT id, email, password_hash FROM users',
    );
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ id: userId, email: 'head@geoconnect.test' });
    expect(await verifyPassword('a-password-i-chose', users[0]!.password_hash)).toBe(true);
    expect(await db.query('SELECT 1 FROM admin_sessions')).toEqual([]);
    const actions = await db.query<{ action: string }>('SELECT action FROM audit_logs ORDER BY created_at');
    expect(actions.map((row) => row.action)).toContain('system.super_admin_credentials_set');
  });

  it('refuses another account’s email, short passwords and non-emails', async () => {
    db = await createMigratedTestDatabase();
    await provisionSuperAdmin(db, { ...base, password: 'the-old-password' });
    await db.query(
      `INSERT INTO users (role, full_name, email, password_hash) VALUES ('admin', 'Other', 'other@geoconnect.test', 'x')`,
    );
    await expect(setSuperAdminCredentials(db, { ...credentials, email: 'other@geoconnect.test' })).rejects.toThrow(
      /already belongs to another account/,
    );
    await expect(setSuperAdminCredentials(db, { ...credentials, password: 'short' })).rejects.toThrow(/12 characters/);
    await expect(setSuperAdminCredentials(db, { ...credentials, email: 'not-an-email' })).rejects.toThrow(/not an email/);
  });
});
