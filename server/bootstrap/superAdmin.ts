import { generatePassword, hashPassword } from '../auth/password.js';
import type { Database } from '../db/database.js';
import { GEOPHYSICS_DEPARTMENT } from '../db/seed.js';

const PROVISION_LOCK_KEY = 47_293_102;

export interface SuperAdminOptions {
  email: string;
  name: string;
  /** When missing, a password is generated outside production. */
  password?: string | undefined;
  nodeEnv: 'development' | 'production' | 'test';
}

export type ProvisionResult =
  | { status: 'exists' }
  | { status: 'created'; userId: string; email: string; generatedPassword?: string };

/**
 * Creates the initial Super Admin if none exists yet. Does nothing on later
 * startups, even if ADMIN_EMAIL or ADMIN_PASSWORD change.
 */
export async function provisionSuperAdmin(db: Database, options: SuperAdminOptions): Promise<ProvisionResult> {
  const email = options.email.trim().toLowerCase();

  return db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [PROVISION_LOCK_KEY]);

    const existing = await tx.query('SELECT 1 FROM users WHERE is_super_admin LIMIT 1');
    if (existing.length > 0) return { status: 'exists' } as const;

    const emailTaken = await tx.query('SELECT 1 FROM users WHERE lower(email) = $1', [email]);
    if (emailTaken.length > 0) {
      throw new Error(
        `Cannot create the Super Admin: ${email} already belongs to another account. Set ADMIN_EMAIL to a different address.`,
      );
    }

    let password = options.password;
    let generatedPassword: string | undefined;
    if (!password) {
      if (options.nodeEnv === 'production') {
        throw new Error('ADMIN_PASSWORD must be set in production to create the initial Super Admin.');
      }
      password = generatedPassword = generatePassword();
    }

    const [department] = await tx.query<{ id: string }>('SELECT id FROM departments WHERE slug = $1', [
      GEOPHYSICS_DEPARTMENT.slug,
    ]);

    const [admin] = await tx.query<{ id: string }>(
      `INSERT INTO users (department_id, role, status, is_super_admin, full_name, email, password_hash, approved_at)
       VALUES ($1, 'admin', 'active', true, $2, $3, $4, now())
       RETURNING id`,
      [department?.id ?? null, options.name, email, await hashPassword(password)],
    );
    if (!admin) throw new Error('Super Admin insert returned no row.');

    await tx.query(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, metadata)
       VALUES (NULL, 'system.super_admin_provisioned', 'user', $1, $2)`,
      [admin.id, JSON.stringify({ email })],
    );

    return generatedPassword
      ? { status: 'created', userId: admin.id, email, generatedPassword }
      : { status: 'created', userId: admin.id, email };
  });
}

export type SetCredentialsResult = { status: 'updated' | 'created'; email: string };

/**
 * Sets the Super Admin's sign-in email and password, creating the Super Admin
 * if there isn't one yet. Used by `npm run admin:password`, run by someone with
 * access to the server, e.g. when the Super Admin has forgotten their password.
 * Signs the Super Admin out everywhere.
 */
export async function setSuperAdminCredentials(
  db: Database,
  input: { email: string; password: string; name: string },
): Promise<SetCredentialsResult> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`${input.email} is not an email address.`);
  if (input.password.length < 12) throw new Error('The password must be at least 12 characters.');
  const hash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [PROVISION_LOCK_KEY]);
    const [current] = await tx.query<{ id: string }>('SELECT id FROM users WHERE is_super_admin LIMIT 1');

    const [owner] = await tx.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (owner && owner.id !== current?.id) {
      throw new Error(`${email} already belongs to another account. Use a different email address.`);
    }

    if (current) {
      await tx.query(
        `UPDATE users SET email = $2, password_hash = $3, status = 'active', updated_at = now() WHERE id = $1`,
        [current.id, email, hash],
      );
      await tx.query('DELETE FROM admin_sessions WHERE user_id = $1', [current.id]);
      await tx.query(
        `INSERT INTO audit_logs (actor_id, action, target_type, target_id, metadata)
         VALUES (NULL, 'system.super_admin_credentials_set', 'user', $1, $2)`,
        [current.id, JSON.stringify({ email })],
      );
      return { status: 'updated', email } as const;
    }

    const [department] = await tx.query<{ id: string }>('SELECT id FROM departments WHERE slug = $1', [
      GEOPHYSICS_DEPARTMENT.slug,
    ]);
    const [admin] = await tx.query<{ id: string }>(
      `INSERT INTO users (department_id, role, status, is_super_admin, full_name, email, password_hash, approved_at)
       VALUES ($1, 'admin', 'active', true, $2, $3, $4, now())
       RETURNING id`,
      [department?.id ?? null, input.name, email, hash],
    );
    if (!admin) throw new Error('Super Admin insert returned no row.');
    await tx.query(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, metadata)
       VALUES (NULL, 'system.super_admin_provisioned', 'user', $1, $2)`,
      [admin.id, JSON.stringify({ email })],
    );
    return { status: 'created', email } as const;
  });
}
