import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import type { AppContext } from './app.js';
import { asyncHandler } from './http.js';
import { metaForPath, renderHead } from './seo.js';

const HEAD_MARKER = '<!--app-head-->';

/**
 * pdf.js loads fonts, character maps and WebAssembly decoders at runtime.
 * Serve them straight from the installed pdfjs-dist package.
 */
function attachPdfjsAssets(app: Express): void {
  const require = createRequire(import.meta.url);
  const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
  for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
    app.use(
      `/pdfjs/${folder}`,
      express.static(path.join(pdfjsRoot, folder), { maxAge: '30d', immutable: true, index: false, fallthrough: false }),
    );
  }
}

/** Every client-side route gets index.html with page-specific <head> tags. */
function attachHtmlRoutes(ctx: AppContext, app: Express, loadTemplate: (url: string) => Promise<string>): void {
  app.get(
    '*',
    asyncHandler(async (req, res) => {
      const [template, meta] = await Promise.all([loadTemplate(req.originalUrl), metaForPath(ctx.db, req.path)]);
      res
        .status(meta.status)
        .type('html')
        .set('Cache-Control', 'no-cache')
        .send(template.replace(HEAD_MARKER, renderHead(meta, ctx.options.siteUrl)));
    }),
  );
}

/**
 * Development: mounts Vite as middleware so the React app gets hot reload on
 * the same port as the API. Returns a function that stops Vite.
 */
export async function attachViteDevServer(
  ctx: AppContext,
  app: Express,
  httpServer: Server,
): Promise<() => Promise<void>> {
  attachPdfjsAssets(app);
  // Imported lazily so production never loads Vite (it is a dev dependency).
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    appType: 'custom',
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
    },
  });
  app.use(vite.middlewares);

  const templatePath = fileURLToPath(new URL('../client/index.html', import.meta.url));
  attachHtmlRoutes(ctx, app, async (url) => vite.transformIndexHtml(url, await readFile(templatePath, 'utf8')));
  return () => vite.close();
}

/** Production: serves the built React app from dist/client. */
export function attachStaticClient(ctx: AppContext, app: Express): void {
  // Compiled to dist/server/frontend.js, so the client build sits at ../client.
  const clientDir = fileURLToPath(new URL('../client', import.meta.url));
  const indexHtml = path.join(clientDir, 'index.html');
  if (!existsSync(indexHtml)) {
    throw new Error(`Built client not found at ${clientDir}. Run "npm run build" first.`);
  }

  attachPdfjsAssets(app);
  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders(res, filePath) {
        // Vite fingerprints files in /assets, so they can be cached forever.
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  const template = readFile(indexHtml, 'utf8');
  attachHtmlRoutes(ctx, app, () => template);
}
