import type { SiteSettings } from '../../shared/types.js';
import type { Database, Queryable } from '../db/database.js';
import { audit } from './audit.js';

// Contact details start empty so the site never shows made-up information.
// Admins fill them in from the dashboard's Settings page.
export const DEFAULT_SETTINGS: SiteSettings = {
  universityName: '',
  departmentName: 'Department of Geophysics',
  contactEmail: '',
  contactPhone: '',
  officeAddress: '',
  officeHours: '',
};

export async function getSettings(db: Queryable): Promise<SiteSettings> {
  const [row] = await db.query<{ settings: Partial<SiteSettings> }>('SELECT settings FROM site_settings WHERE id');
  const stored = row?.settings ?? {};
  const merged = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
    const value = stored[key];
    if (typeof value === 'string') merged[key] = value;
  }
  return merged;
}

export async function saveSettings(db: Database, settings: SiteSettings, actorId: string): Promise<SiteSettings> {
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO site_settings (id, settings, updated_by, updated_at) VALUES (true, $1, $2, now())
       ON CONFLICT (id) DO UPDATE SET settings = EXCLUDED.settings, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [JSON.stringify(settings), actorId],
    );
    await audit(tx, actorId, 'settings.updated', null);
  });
  return getSettings(db);
}
