import type { Migration } from './index.js';

export const initialSchema: Migration = {
  id: '0001_initial_schema',
  sql: `
    CREATE TABLE departments (
      id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug        text NOT NULL UNIQUE,
      name        text NOT NULL,
      created_at  timestamptz NOT NULL DEFAULT now(),
      updated_at  timestamptz NOT NULL DEFAULT now()
    );

    -- One table for all three portals. role decides which portal an account
    -- belongs to; status drives the student approval queue.
    CREATE TABLE users (
      id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      department_id   uuid REFERENCES departments (id) ON DELETE RESTRICT,
      role            text NOT NULL CHECK (role IN ('student', 'lecturer', 'admin')),
      status          text NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'active', 'rejected', 'suspended')),
      is_super_admin  boolean NOT NULL DEFAULT false,
      full_name       text NOT NULL,
      email           text NOT NULL,
      password_hash   text NOT NULL,
      matric_number   text,
      staff_number    text,
      level           smallint CHECK (level IN (100, 200, 300, 400, 500)),
      approved_by     uuid REFERENCES users (id) ON DELETE SET NULL,
      approved_at     timestamptz,
      last_login_at   timestamptz,
      created_at      timestamptz NOT NULL DEFAULT now(),
      updated_at      timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT users_super_admin_is_admin CHECK (NOT is_super_admin OR role = 'admin')
    );

    CREATE UNIQUE INDEX users_email_key ON users (lower(email));
    CREATE UNIQUE INDEX users_matric_number_key ON users (upper(matric_number))
      WHERE matric_number IS NOT NULL;
    CREATE UNIQUE INDEX users_staff_number_key ON users (upper(staff_number))
      WHERE staff_number IS NOT NULL;
    CREATE INDEX users_role_status_idx ON users (role, status);

    CREATE TABLE audit_logs (
      id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      actor_id     uuid REFERENCES users (id) ON DELETE SET NULL,
      action       text NOT NULL,
      target_type  text,
      target_id    text,
      metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at   timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX audit_logs_created_at_idx ON audit_logs (created_at DESC);
    CREATE INDEX audit_logs_actor_id_idx ON audit_logs (actor_id);
  `,
};
