import type { Migration } from './index.js';

export const resourceHub: Migration = {
  id: '0002_resource_hub',
  sql: `
    CREATE TABLE courses (
      id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      department_id  uuid REFERENCES departments (id) ON DELETE RESTRICT,
      code           text NOT NULL,
      slug           text NOT NULL,
      title          text NOT NULL,
      description    text,
      level          smallint NOT NULL CHECK (level IN (100, 200, 300, 400)),
      semester       smallint CHECK (semester IN (1, 2)),
      created_at     timestamptz NOT NULL DEFAULT now(),
      updated_at     timestamptz NOT NULL DEFAULT now()
    );

    CREATE UNIQUE INDEX courses_slug_key ON courses (slug);
    CREATE INDEX courses_level_code_idx ON courses (level, code);

    -- Each row is one PDF. The file itself lives in file storage under storage_key.
    CREATE TABLE materials (
      id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      course_id       uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
      title           text NOT NULL,
      kind            text NOT NULL DEFAULT 'notes'
                        CHECK (kind IN ('notes', 'slides', 'handout', 'other')),
      storage_key     text NOT NULL UNIQUE,
      file_name       text NOT NULL,
      size_bytes      bigint NOT NULL CHECK (size_bytes > 0),
      page_count      integer CHECK (page_count > 0),
      sha256          text NOT NULL,
      download_count  integer NOT NULL DEFAULT 0,
      view_count      integer NOT NULL DEFAULT 0,
      uploaded_by     uuid REFERENCES users (id) ON DELETE SET NULL,
      created_at      timestamptz NOT NULL DEFAULT now(),
      updated_at      timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX materials_course_id_idx ON materials (course_id, created_at DESC);
    CREATE INDEX materials_created_at_idx ON materials (created_at DESC);

    -- One row per preview or download, for the admin statistics.
    CREATE TABLE material_events (
      id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      material_id  uuid NOT NULL REFERENCES materials (id) ON DELETE CASCADE,
      kind         text NOT NULL CHECK (kind IN ('view', 'download')),
      created_at   timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX material_events_created_at_idx ON material_events (created_at);
    CREATE INDEX material_events_material_id_idx ON material_events (material_id);

    -- Reports from the contact page: broken links, missing materials, other issues.
    CREATE TABLE reports (
      id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      kind            text NOT NULL CHECK (kind IN ('broken_link', 'missing_material', 'other')),
      course_code     text,
      material_id     uuid REFERENCES materials (id) ON DELETE SET NULL,
      message         text NOT NULL,
      reporter_name   text,
      reporter_email  text,
      status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
      resolved_by     uuid REFERENCES users (id) ON DELETE SET NULL,
      resolved_at     timestamptz,
      created_at      timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX reports_status_created_at_idx ON reports (status, created_at DESC);

    -- Admin sign-in sessions. Only a SHA-256 hash of the cookie token is stored.
    CREATE TABLE admin_sessions (
      token_hash    text PRIMARY KEY,
      user_id       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      user_agent    text,
      created_at    timestamptz NOT NULL DEFAULT now(),
      last_seen_at  timestamptz NOT NULL DEFAULT now(),
      expires_at    timestamptz NOT NULL
    );

    CREATE INDEX admin_sessions_user_id_idx ON admin_sessions (user_id);
    CREATE INDEX admin_sessions_expires_at_idx ON admin_sessions (expires_at);

    -- Single-row table for contact details and names shown on the public site.
    CREATE TABLE site_settings (
      id          boolean PRIMARY KEY DEFAULT true CHECK (id),
      settings    jsonb NOT NULL DEFAULT '{}'::jsonb,
      updated_by  uuid REFERENCES users (id) ON DELETE SET NULL,
      updated_at  timestamptz NOT NULL DEFAULT now()
    );

    INSERT INTO site_settings (id) VALUES (true);
  `,
};
