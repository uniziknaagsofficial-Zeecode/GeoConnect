// Admin sign-in sessions and admin accounts.
import { createHash, randomBytes } from 'node:crypto';
import type { AdminAccount, AdminIdentity, UserStatus } from '../../shared/types.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import type { Database, Queryable } from '../db/database.js';
import { GEOPHYSICS_DEPARTMENT } from '../db/seed.js';
import { HttpError, notFound } from '../http.js';
import { audit } from './audit.js';
import { iso } from './rows.js';

export const SESSION_COOKIE = 'gc_session';
export const SESSION_DAYS = 7;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Verifying against this when the email is unknown keeps response times similar,
// so the login form doesn't reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')));

export class InvalidCredentialsError extends HttpError {
  constructor() {
    super(401, 'invalid_credentials', 'Incorrect email or password.');
  }
}

/** Checks an admin's email and password. Returns their identity, or throws. */
export async function authenticate(db: Queryable, email: string, password: string): Promise<AdminIdentity> {
  const [user] = await db.query<{
    id: string;
    email: string;
    full_name: string;
    is_super_admin: boolean;
    password_hash: string;
    status: UserStatus;
  }>(
    `SELECT id, email, full_name, is_super_admin, password_hash, status
     FROM users WHERE lower(email) = lower($1) AND role = 'admin'`,
    [email],
  );

  const valid = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid) throw new InvalidCredentialsError();
  if (user.status !== 'active') {
    throw new HttpError(403, 'account_suspended', 'This account is suspended. Ask the Super Admin to restore it.');
  }
  return { id: user.id, email: user.email, fullName: user.full_name, isSuperAdmin: user.is_super_admin };
}

export async function createSession(db: Database, admin: AdminIdentity, userAgent: string | undefined) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO admin_sessions (token_hash, user_id, user_agent, expires_at) VALUES ($1, $2, $3, $4)`,
      [hashToken(token), admin.id, userAgent?.slice(0, 300) ?? null, expiresAt],
    );
    await tx.query('UPDATE users SET last_login_at = now() WHERE id = $1', [admin.id]);
    await audit(tx, admin.id, 'admin.signed_in', { type: 'user', id: admin.id });
  });
  return { token, expiresAt };
}

/** Looks up the admin behind a session cookie. Suspended accounts and expired sessions return null. */
export async function findSession(db: Queryable, token: string): Promise<AdminIdentity | null> {
  const [row] = await db.query<{ id: string; email: string; full_name: string; is_super_admin: boolean }>(
    `SELECT u.id, u.email, u.full_name, u.is_super_admin
     FROM admin_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.role = 'admin' AND u.status = 'active'`,
    [hashToken(token)],
  );
  return row ? { id: row.id, email: row.email, fullName: row.full_name, isSuperAdmin: row.is_super_admin } : null;
}

export async function deleteSession(db: Queryable, token: string): Promise<void> {
  await db.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hashToken(token)]);
}

export async function deleteExpiredSessions(db: Queryable): Promise<void> {
  await db.query('DELETE FROM admin_sessions WHERE expires_at <= now()');
}

export async function changePassword(
  db: Database,
  admin: AdminIdentity,
  currentPassword: string,
  newPassword: string,
  keepToken: string,
): Promise<void> {
  const [user] = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [
    admin.id,
  ]);
  if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
    throw new HttpError(400, 'validation_error', 'Your current password is incorrect.', {
      currentPassword: 'Your current password is incorrect.',
    });
  }
  const hash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [admin.id, hash]);
    // Sign out every other device.
    await tx.query('DELETE FROM admin_sessions WHERE user_id = $1 AND token_hash <> $2', [
      admin.id,
      hashToken(keepToken),
    ]);
    await audit(tx, admin.id, 'admin.password_changed', { type: 'user', id: admin.id });
  });
}

// ---------- Admin accounts (Super Admin only) ----------

interface AccountRow {
  id: string;
  email: string;
  full_name: string;
  is_super_admin: boolean;
  status: UserStatus;
  last_login_at: Date | null;
  created_at: Date;
}

const toAccount = (row: AccountRow): AdminAccount => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
  isSuperAdmin: row.is_super_admin,
  status: row.status,
  lastLoginAt: row.last_login_at ? iso(row.last_login_at) : null,
  createdAt: iso(row.created_at),
});

const ACCOUNT_COLUMNS = 'id, email, full_name, is_super_admin, status, last_login_at, created_at';

export async function listAdmins(db: Queryable): Promise<AdminAccount[]> {
  const rows = await db.query<AccountRow>(
    `SELECT ${ACCOUNT_COLUMNS} FROM users WHERE role = 'admin' ORDER BY is_super_admin DESC, full_name`,
  );
  return rows.map(toAccount);
}

export async function createAdmin(
  db: Database,
  input: { fullName: string; email: string; password: string },
  actor: AdminIdentity,
): Promise<AdminAccount> {
  const hash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const taken = await tx.query('SELECT 1 FROM users WHERE lower(email) = $1', [input.email]);
    if (taken.length > 0) {
      throw new HttpError(409, 'email_taken', 'An account with that email already exists.', {
        email: 'An account with that email already exists.',
      });
    }
    const [row] = await tx.query<AccountRow>(
      `INSERT INTO users (department_id, role, status, full_name, email, password_hash, approved_by, approved_at)
       VALUES ((SELECT id FROM departments WHERE slug = $1), 'admin', 'active', $2, $3, $4, $5, now())
       RETURNING ${ACCOUNT_COLUMNS}`,
      [GEOPHYSICS_DEPARTMENT.slug, input.fullName, input.email, hash, actor.id],
    );
    if (!row) throw new Error('Admin insert returned no row.');
    await audit(tx, actor.id, 'admin.created', { type: 'user', id: row.id }, { email: input.email });
    return toAccount(row);
  });
}

export async function setAdminStatus(
  db: Database,
  id: string,
  status: 'active' | 'suspended',
  actor: AdminIdentity,
): Promise<AdminAccount> {
  if (id === actor.id) {
    throw new HttpError(400, 'cannot_change_self', 'You cannot suspend your own account.');
  }
  return db.transaction(async (tx) => {
    const [row] = await tx.query<AccountRow>(
      `UPDATE users SET status = $2, updated_at = now()
       WHERE id = $1 AND role = 'admin' AND NOT is_super_admin
       RETURNING ${ACCOUNT_COLUMNS}`,
      [id, status],
    );
    if (!row) throw notFound('That admin account was not found, or is the Super Admin.');
    if (status === 'suspended') await tx.query('DELETE FROM admin_sessions WHERE user_id = $1', [id]);
    await audit(tx, actor.id, `admin.${status}`, { type: 'user', id });
    return toAccount(row);
  });
}

/** Sets a new temporary password for another admin and signs them out everywhere. */
export async function resetAdminPassword(
  db: Database,
  id: string,
  newPassword: string,
  actor: AdminIdentity,
): Promise<void> {
  if (id === actor.id) {
    throw new HttpError(400, 'cannot_change_self', 'Change your own password from the Account page.');
  }
  const hash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    const [row] = await tx.query<{ id: string }>(
      `UPDATE users SET password_hash = $2, updated_at = now()
       WHERE id = $1 AND role = 'admin' AND NOT is_super_admin
       RETURNING id`,
      [id, hash],
    );
    if (!row) throw notFound('That admin account was not found, or is the Super Admin.');
    await tx.query('DELETE FROM admin_sessions WHERE user_id = $1', [id]);
    await audit(tx, actor.id, 'admin.password_reset', { type: 'user', id });
  });
}
