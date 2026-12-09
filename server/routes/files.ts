import { Router } from 'express';
import type { AppContext } from '../app.js';
import { asyncHandler, contentDisposition, escapeHtml } from '../http.js';
import { SESSION_COOKIE, findSession } from '../services/auth.js';
import { getMaterialFile, recordMaterialEvent } from '../services/materials.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function missingFilePage(): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>File not available</title>
<body style="font-family:system-ui,sans-serif;max-width:36rem;margin:4rem auto;padding:0 1.25rem;line-height:1.5;color:#10261d;background:#efe8da">
<h1 style="font-size:1.5rem">This file is not available</h1>
<p>It may have been removed or replaced. ${escapeHtml('Please report it so the department can fix it.')}</p>
<p><a href="/contact?kind=broken_link" style="color:#c9381f">Report a broken link</a> · <a href="/" style="color:#0f3b2c">Back to the resource hub</a></p>
</body></html>`;
}

/**
 * /files/:id/view streams a PDF inline (for previews), /files/:id/download as
 * an attachment. Both support HTTP range requests, which the PDF viewer uses
 * to load large documents page by page.
 */
export function filesRouter(ctx: AppContext): Router {
  const router = Router();

  router.get(
    '/:id/:mode(view|download)',
    asyncHandler(async (req, res, next) => {
      const id = String(req.params.id);
      const mode = req.params.mode === 'download' ? 'download' : 'view';
      const material = UUID.test(id) ? await getMaterialFile(ctx.db, id) : null;

      if (!material || !ctx.storage.exists(material.storageKey)) {
        if (material) ctx.logger.error(`Stored file missing for material ${id}: ${material.storageKey}`);
        res.status(404).type('html').set('Cache-Control', 'no-store').send(missingFilePage());
        return;
      }

      // Count one view/download per open, not per chunk: the PDF viewer opens with a
      // plain request, then fetches byte ranges. Resumed downloads send "bytes=0-".
      // Admins checking their own uploads aren't counted: the figures are about students.
      const range = req.headers.range;
      if (req.method === 'GET' && (!range || range.trim() === 'bytes=0-')) {
        const token: unknown = req.cookies?.[SESSION_COOKIE];
        (async () => {
          if (typeof token === 'string' && token && (await findSession(ctx.db, token))) return;
          await recordMaterialEvent(ctx.db, id, mode);
        })().catch((error) => ctx.logger.error(`Could not record ${mode} for material ${id}`, error));
      }

      res.sendFile(
        ctx.storage.pathFor(material.storageKey),
        {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': contentDisposition(mode === 'download' ? 'attachment' : 'inline', material.fileName),
            'Cache-Control': 'private, no-cache',
            'X-Robots-Tag': 'noindex',
          },
          cacheControl: false,
          dotfiles: 'deny',
        },
        (error) => {
          if (error && !res.headersSent) next(error);
        },
      );
    }),
  );

  return router;
}
