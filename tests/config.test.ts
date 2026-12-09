import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../server/config.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5434/geoconnect';

describe('loadConfig', () => {
  it('applies defaults when only DATABASE_URL is set', () => {
    const config = loadConfig({ DATABASE_URL });
    expect(config).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      ADMIN_EMAIL: 'admin@geoconnect.local',
      ADMIN_NAME: 'Departmental Administrator',
    });
    expect(config.GEMINI_API_KEY).toBeUndefined();
    expect(config.ADMIN_PASSWORD).toBeUndefined();
  });

  it('treats blank values as unset', () => {
    const config = loadConfig({ DATABASE_URL, GEMINI_API_KEY: '', ADMIN_PASSWORD: '  ', PORT: '' });
    expect(config.GEMINI_API_KEY).toBeUndefined();
    expect(config.ADMIN_PASSWORD).toBeUndefined();
    expect(config.PORT).toBe(3000);
  });

  it('parses PORT as a number', () => {
    expect(loadConfig({ DATABASE_URL, PORT: '4100' }).PORT).toBe(4100);
  });

  it('requires DATABASE_URL', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a short ADMIN_PASSWORD', () => {
    expect(() => loadConfig({ DATABASE_URL, ADMIN_PASSWORD: 'short' })).toThrow(/at least 12 characters/);
  });

  it('rejects an invalid ADMIN_EMAIL', () => {
    expect(() => loadConfig({ DATABASE_URL, ADMIN_EMAIL: 'not-an-email' })).toThrow(/ADMIN_EMAIL/);
  });
});
