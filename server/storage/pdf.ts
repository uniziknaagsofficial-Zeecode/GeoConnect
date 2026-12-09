import { createHash } from 'node:crypto';
import { open, readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { HttpError } from '../http.js';

export interface PdfInfo {
  sizeBytes: number;
  sha256: string;
  /** null when the page count can't be read (e.g. unusual or damaged files). */
  pageCount: number | null;
}

/** The PDF spec allows a little junk before the header; readers look in the first 1 KB. */
async function hasPdfHeader(filePath: string): Promise<boolean> {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(1024);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).includes('%PDF-');
  } finally {
    await handle.close();
  }
}

/**
 * Checks that an uploaded file really is a PDF (by content, not by name) and
 * reads its size, checksum and page count.
 */
export async function inspectPdf(filePath: string, displayName: string): Promise<PdfInfo> {
  if (!(await hasPdfHeader(filePath))) {
    throw new HttpError(415, 'not_a_pdf', `${displayName} is not a PDF file.`);
  }
  const bytes = await readFile(filePath);
  const sha256 = createHash('sha256').update(bytes).digest('hex');

  let pageCount: number | null = null;
  try {
    const document = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    pageCount = document.getPageCount() || null;
  } catch {
    // Still a PDF by its header; it just can't be parsed here. Browsers usually cope.
  }
  return { sizeBytes: bytes.length, sha256, pageCount };
}

/** "week_3-seismic-refraction.pdf" → "Week 3 seismic refraction" */
export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.pdf$/i, '').replace(/[_\s-]+/g, ' ').trim();
  if (!base) return 'Untitled document';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/**
 * Browsers send multipart file names as UTF-8, but the parser reads them as
 * Latin-1. Re-decode when the result is valid UTF-8.
 */
export function decodeUploadName(name: string): string {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('�') ? name : decoded;
}
