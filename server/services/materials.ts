// Admin material management, plus the view/download counters used by the file routes.
import { randomUUID } from 'node:crypto';
import type { Material, MaterialKind } from '../../shared/types.js';
import type { Database, Queryable } from '../db/database.js';
import { notFound } from '../http.js';
import type { Logger } from '../logger.js';
import { materialStorageKey, type FileStorage } from '../storage/fileStorage.js';
import { decodeUploadName, inspectPdf, titleFromFileName, type PdfInfo } from '../storage/pdf.js';
import { audit } from './audit.js';
import { MATERIAL_COLUMNS, toMaterial, type MaterialRow } from './rows.js';

interface PreparedFile {
  id: string;
  key: string;
  fileName: string;
  info: PdfInfo;
}

/** Validates temp uploads and moves them into storage. Removes anything stored if a later file fails. */
async function storeUploads(storage: FileStorage, files: Express.Multer.File[]): Promise<PreparedFile[]> {
  const inspected: { file: Express.Multer.File; fileName: string; info: PdfInfo }[] = [];
  for (const file of files) {
    const fileName = decodeUploadName(file.originalname);
    inspected.push({ file, fileName, info: await inspectPdf(file.path, fileName) });
  }

  const stored: PreparedFile[] = [];
  try {
    for (const { file, fileName, info } of inspected) {
      const id = randomUUID();
      const key = materialStorageKey(id);
      await storage.put(file.path, key);
      stored.push({ id, key, fileName, info });
    }
  } catch (error) {
    await Promise.all(stored.map((s) => storage.remove(s.key)));
    throw error;
  }
  return stored;
}

async function getMaterial(db: Queryable, id: string): Promise<Material & { viewCount: number }> {
  const [row] = await db.query<MaterialRow>(
    `SELECT ${MATERIAL_COLUMNS} FROM materials m JOIN courses c ON c.id = m.course_id WHERE m.id = $1`,
    [id],
  );
  if (!row) throw notFound('That document no longer exists.');
  return { ...toMaterial(row), viewCount: row.view_count };
}

export async function addMaterials(
  db: Database,
  storage: FileStorage,
  courseId: string,
  files: Express.Multer.File[],
  options: { kind: MaterialKind; title: string | null },
  actorId: string,
): Promise<Material[]> {
  const [course] = await db.query<{ code: string }>('SELECT code FROM courses WHERE id = $1', [courseId]);
  if (!course) throw notFound('That course no longer exists.');

  const stored = await storeUploads(storage, files);
  try {
    const ids = await db.transaction(async (tx) => {
      const created: string[] = [];
      for (const file of stored) {
        // A typed title only makes sense for a single file; batches are titled from file names.
        const title = stored.length === 1 && options.title ? options.title : titleFromFileName(file.fileName);
        await tx.query(
          `INSERT INTO materials (id, course_id, title, kind, storage_key, file_name, size_bytes, page_count, sha256, uploaded_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            file.id,
            courseId,
            title,
            options.kind,
            file.key,
            file.fileName,
            file.info.sizeBytes,
            file.info.pageCount,
            file.info.sha256,
            actorId,
          ],
        );
        await audit(tx, actorId, 'material.uploaded', { type: 'material', id: file.id }, {
          course: course.code,
          fileName: file.fileName,
          sizeBytes: file.info.sizeBytes,
        });
        created.push(file.id);
      }
      await tx.query('UPDATE courses SET updated_at = now() WHERE id = $1', [courseId]);
      return created;
    });
    return Promise.all(ids.map((id) => getMaterial(db, id)));
  } catch (error) {
    await Promise.all(stored.map((s) => storage.remove(s.key)));
    throw error;
  }
}

export async function updateMaterial(
  db: Database,
  id: string,
  changes: { title?: string | undefined; kind?: MaterialKind | undefined },
  actorId: string,
): Promise<Material> {
  await db.transaction(async (tx) => {
    const updated = await tx.query<{ id: string }>(
      `UPDATE materials
       SET title = coalesce($2, title), kind = coalesce($3, kind), updated_at = now()
       WHERE id = $1
       RETURNING id`,
      [id, changes.title ?? null, changes.kind ?? null],
    );
    if (!updated[0]) throw notFound('That document no longer exists.');
    await audit(tx, actorId, 'material.updated', { type: 'material', id }, changes);
  });
  return getMaterial(db, id);
}

/** Swaps the PDF behind a material, keeping its id, title and statistics. */
export async function replaceMaterialFile(
  db: Database,
  storage: FileStorage,
  id: string,
  file: Express.Multer.File,
  actorId: string,
  logger: Logger,
): Promise<Material> {
  const [existing] = await db.query<{ storage_key: string }>('SELECT storage_key FROM materials WHERE id = $1', [id]);
  if (!existing) throw notFound('That document no longer exists.');

  const [stored] = await storeUploads(storage, [file]);
  if (!stored) throw new Error('No file was stored.');
  try {
    await db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE materials
         SET storage_key = $2, file_name = $3, size_bytes = $4, page_count = $5, sha256 = $6, updated_at = now()
         WHERE id = $1
         RETURNING id`,
        [id, stored.key, stored.fileName, stored.info.sizeBytes, stored.info.pageCount, stored.info.sha256],
      );
      if (!updated[0]) throw notFound('That document no longer exists.');
      await audit(tx, actorId, 'material.replaced', { type: 'material', id }, { fileName: stored.fileName });
    });
  } catch (error) {
    await storage.remove(stored.key);
    throw error;
  }
  await storage.remove(existing.storage_key).catch((error) => logger.error('Could not delete replaced file', error));
  return getMaterial(db, id);
}

export async function deleteMaterial(
  db: Database,
  storage: FileStorage,
  id: string,
  actorId: string,
  logger: Logger,
): Promise<void> {
  const key = await db.transaction(async (tx) => {
    const [deleted] = await tx.query<{ storage_key: string; title: string; course_id: string }>(
      'DELETE FROM materials WHERE id = $1 RETURNING storage_key, title, course_id',
      [id],
    );
    if (!deleted) throw notFound('That document no longer exists.');
    await tx.query('UPDATE courses SET updated_at = now() WHERE id = $1', [deleted.course_id]);
    await audit(tx, actorId, 'material.deleted', { type: 'material', id }, { title: deleted.title });
    return deleted.storage_key;
  });
  await storage.remove(key).catch((error) => logger.error('Could not delete material file', error));
}

// ---------- File serving ----------

export interface MaterialFile {
  storageKey: string;
  fileName: string;
}

export async function getMaterialFile(db: Queryable, id: string): Promise<MaterialFile | null> {
  const [row] = await db.query<{ storage_key: string; file_name: string }>(
    'SELECT storage_key, file_name FROM materials WHERE id = $1',
    [id],
  );
  return row ? { storageKey: row.storage_key, fileName: row.file_name } : null;
}

export async function recordMaterialEvent(db: Database, id: string, kind: 'view' | 'download'): Promise<void> {
  const column = kind === 'view' ? 'view_count' : 'download_count';
  await db.transaction(async (tx) => {
    await tx.query(`UPDATE materials SET ${column} = ${column} + 1 WHERE id = $1`, [id]);
    await tx.query('INSERT INTO material_events (material_id, kind) VALUES ($1, $2)', [id, kind]);
  });
}
