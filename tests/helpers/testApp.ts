import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp, type AppContext, type AppOptions } from '../../server/app.js';
import { provisionSuperAdmin } from '../../server/bootstrap/superAdmin.js';
import type { Database } from '../../server/db/database.js';
import { createSamplePdf } from '../../server/demo/samplePdf.js';
import { silentLogger } from '../../server/logger.js';
import { createLocalFileStorage, prepareFileStorage, type FileStorage } from '../../server/storage/fileStorage.js';
import { createMigratedTestDatabase } from './testDatabase.js';

export const TEST_OPTIONS: AppOptions = {
  maxUploadBytes: 256 * 1024,
  siteUrl: 'https://geoconnect.test',
  production: false,
  trustProxy: false,
};

export const SUPER_ADMIN = { email: 'super@geoconnect.test', password: 'super-admin-test-password' };

/** Context for routes that never touch uploaded files (health checks and the like). */
export function contextFor(db: Database, overrides: Partial<AppContext> = {}): AppContext {
  return {
    db,
    ai: null,
    logger: silentLogger,
    storage: createLocalFileStorage(path.join(os.tmpdir(), 'geoconnect-unused-storage')),
    options: TEST_OPTIONS,
    ...overrides,
  };
}

export interface TestApp {
  db: Database;
  storage: FileStorage;
  app: ReturnType<typeof createApp>;
  close(): Promise<void>;
}

/** A fresh database, a temporary storage folder and the app on top of them. */
export async function createTestApp(options: Partial<AppOptions> = {}): Promise<TestApp> {
  const db = await createMigratedTestDatabase();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'geoconnect-test-'));
  const storage = createLocalFileStorage(dir);
  await prepareFileStorage(storage);
  const app = createApp(contextFor(db, { storage, options: { ...TEST_OPTIONS, ...options } }));
  return {
    db,
    storage,
    app,
    async close() {
      await db.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

/** Creates the Super Admin and returns a supertest agent that carries its session cookie. */
export async function signInSuperAdmin(test: TestApp) {
  await provisionSuperAdmin(test.db, {
    email: SUPER_ADMIN.email,
    name: 'Super Admin',
    password: SUPER_ADMIN.password,
    nodeEnv: 'test',
  });
  const agent = request.agent(test.app);
  await agent.post('/api/v1/admin/session').send(SUPER_ADMIN).expect(200);
  return agent;
}

export async function samplePdf(title = 'Lecture notes', pages = 3): Promise<Buffer> {
  return Buffer.from(await createSamplePdf({ courseCode: 'GPH 101', courseTitle: 'Test course', title, pages, seed: 1 }));
}

/** Waits for a condition that the server settles in the background (e.g. view counting). */
export async function eventually<T>(check: () => Promise<T>, accept: (value: T) => boolean, timeoutMs = 2000): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (accept(value) || Date.now() - started > timeoutMs) return value;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}
