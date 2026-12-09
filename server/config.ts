import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string({ error: 'DATABASE_URL is required. Copy .env.example to .env.local.' }),
  GEMINI_API_KEY: z.string().optional(),
  ADMIN_EMAIL: z.email('ADMIN_EMAIL must be an email address').default('admin@geoconnect.local'),
  ADMIN_PASSWORD: z.string().min(12, 'ADMIN_PASSWORD must be at least 12 characters').optional(),
  ADMIN_NAME: z.string().default('Departmental Administrator'),
  /** Where uploaded PDFs are stored. Relative paths are resolved from the project folder. */
  UPLOAD_DIR: z.string().default('storage'),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(500).default(50),
  /** Public address of the site, used for canonical links and the sitemap. */
  SITE_URL: z
    .url('SITE_URL must be a full URL such as https://geophysics.example.edu')
    .transform((url) => url.replace(/\/+$/, ''))
    .optional(),
  /** Set to true when running behind a reverse proxy, so client IPs are read correctly. */
  TRUST_PROXY: z
    .enum(['true', 'false', '1', '0'])
    .default('false')
    .transform((value) => value === 'true' || value === '1'),
});

export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/**
 * Validates environment variables. Blank values count as unset, so an empty
 * `GEMINI_API_KEY=` line in .env.local behaves the same as leaving it out.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const present = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const result = configSchema.safeParse(present);
  if (!result.success) {
    throw new ConfigError(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** The site's public base URL, without a trailing slash. */
export function siteUrl(config: Pick<Config, 'SITE_URL' | 'PORT'>): string {
  return config.SITE_URL ?? `http://localhost:${config.PORT}`;
}

/**
 * Loads .env.local, then .env, from the project root into process.env.
 * Variables already set in the real environment always win, and .env.local
 * wins over .env.
 */
export function loadEnvFiles(dir: string = process.cwd()): string[] {
  const loaded: string[] = [];
  for (const file of ['.env.local', '.env']) {
    const filePath = path.join(dir, file);
    if (!existsSync(filePath)) continue;
    const values = parseEnv(readFileSync(filePath, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
    loaded.push(file);
  }
  return loaded;
}
