import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { createGeminiClient } from '../server/ai/gemini.js';
import type { Database } from '../server/db/database.js';
import { contextFor } from './helpers/testApp.js';
import { createMigratedTestDatabase } from './helpers/testDatabase.js';

let db: Database;
beforeAll(async () => {
  db = await createMigratedTestDatabase();
});
afterAll(async () => {
  await db.close();
});

describe('GET /api/v1/health', () => {
  it('reports ok when the database answers', async () => {
    const app = createApp(contextFor(db));
    const res = await request(app).get('/api/v1/health').expect(200);

    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({ status: 'ok', checks: { database: 'up', ai: 'not_configured' } });
    expect(Number.isNaN(Date.parse(res.body.time))).toBe(false);
  });

  it('reports AI as configured when a Gemini key is set', async () => {
    const app = createApp(contextFor(db, { ai: createGeminiClient('test-key') }));
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.body.checks.ai).toBe('configured');
  });

  it('returns 503 when the database is down', async () => {
    const brokenDb: Database = {
      ...db,
      query: () => Promise.reject(new Error('connection refused')),
    };
    const app = createApp(contextFor(brokenDb));
    const res = await request(app).get('/api/v1/health').expect(503);
    expect(res.body).toMatchObject({ status: 'degraded', checks: { database: 'down' } });
  });
});

describe('API errors', () => {
  it('returns JSON 404 for unknown API routes', async () => {
    const app = createApp(contextFor(db));
    const res = await request(app).get('/api/v1/does-not-exist').expect(404);
    expect(res.body).toEqual({ error: { code: 'not_found', message: 'No such API route.' } });
  });

  it('returns JSON 400 for malformed JSON bodies', async () => {
    const app = createApp(contextFor(db));
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":')
      .expect(400);
    expect(res.body.error.code).toBe('invalid_json');
  });

  it('does not advertise Express', async () => {
    const app = createApp(contextFor(db));
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
