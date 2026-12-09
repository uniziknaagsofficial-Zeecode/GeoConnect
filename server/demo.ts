// npm run seed:demo: fills an empty database with clearly labelled sample
// courses and PDFs, for trying the site out. Never needed in production.
import path from 'node:path';
import { loadConfig, loadEnvFiles } from './config.js';
import { runMigrations } from './db/migrate.js';
import { createPostgresDatabase } from './db/postgres.js';
import { seedBaseline } from './db/seed.js';
import { seedDemo } from './demo/seedDemo.js';
import { consoleLogger as logger } from './logger.js';
import { createLocalFileStorage, prepareFileStorage } from './storage/fileStorage.js';

loadEnvFiles();
const config = loadConfig();
const db = createPostgresDatabase(config.DATABASE_URL, logger);
try {
  await runMigrations(db);
  await seedBaseline(db);
  const storage = createLocalFileStorage(path.resolve(config.UPLOAD_DIR));
  await prepareFileStorage(storage);
  const result = await seedDemo(db, storage);
  if (result) {
    logger.info(`Added ${result.courses} sample courses with ${result.materials} sample PDFs.`);
  } else {
    logger.info('The database already has courses, so no demo content was added.');
  }
} catch (error) {
  logger.error('Demo seed failed', error);
  process.exitCode = 1;
} finally {
  await db.close();
}
