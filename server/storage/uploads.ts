import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import multer from 'multer';
import { HttpError } from '../http.js';
import type { FileStorage } from './fileStorage.js';
import { decodeUploadName } from './pdf.js';

export const MAX_FILES_PER_UPLOAD = 20;

/** Multer middleware that writes PDFs to the storage temp folder. Content is checked later by inspectPdf. */
export function pdfUploader(storage: FileStorage, maxBytes: number) {
  return multer({
    storage: multer.diskStorage({
      destination: storage.tempDir,
      filename: (_req, _file, done) => done(null, `${randomUUID()}.upload`),
    }),
    limits: { fileSize: maxBytes, files: MAX_FILES_PER_UPLOAD, fields: 10 },
    fileFilter: (_req, file, done) => {
      const name = decodeUploadName(file.originalname);
      if (file.mimetype === 'application/pdf' || /\.pdf$/i.test(name)) {
        done(null, true);
      } else {
        done(new HttpError(415, 'not_a_pdf', `${name} is not a PDF. Only PDF files can be uploaded.`));
      }
    },
  });
}

export function uploadedFiles(files: unknown): Express.Multer.File[] {
  if (Array.isArray(files)) return files as Express.Multer.File[];
  return [];
}

/** Deletes temp files left over from a request, whatever happened to it. */
export async function discardTempFiles(files: Express.Multer.File[]): Promise<void> {
  await Promise.all(files.map((file) => rm(file.path, { force: true }).catch(() => {})));
}
