import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { ZodError, type ZodType } from 'zod';
import type { ApiErrorBody } from '../shared/types.js';
import type { Logger } from './logger.js';

/** An error with an HTTP status and a message that is safe to show users. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const notFound = (message = 'Not found.') => new HttpError(404, 'not_found', message);

/** Express 4 doesn't catch rejected promises, so async handlers go through this. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

/** Parses input with a zod schema, turning failures into a 400 with per-field messages. */
export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw validationError(result.error);
}

function validationError(error: ZodError): HttpError {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    fields[key] ??= issue.message;
  }
  const first = Object.values(fields)[0] ?? 'Some fields are invalid.';
  return new HttpError(400, 'validation_error', first, fields);
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
): void {
  const body: ApiErrorBody = { error: fields ? { code, message, fields } : { code, message } };
  res.status(status).json(body);
}

export const apiNotFound: RequestHandler = (_req, res) => {
  sendError(res, 404, 'not_found', 'No such API route.');
};

export function apiErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof HttpError) {
      sendError(res, error.status, error.code, error.message, error.fields);
      return;
    }
    if (error instanceof ZodError) {
      const http = validationError(error);
      sendError(res, http.status, http.code, http.message, http.fields);
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        sendError(res, 413, 'file_too_large', 'That file is larger than the upload limit.');
      } else {
        sendError(res, 400, 'upload_error', `Upload failed: ${error.message}`);
      }
      return;
    }
    // Malformed JSON request bodies come from the client, not the server.
    if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
      sendError(res, 400, 'invalid_json', 'The request body is not valid JSON.');
      return;
    }
    logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, error);
    sendError(res, 500, 'internal_error', 'Something went wrong on our side. Please try again.');
  };
}

/** Builds a Content-Disposition header value that survives non-ASCII file names. */
export function contentDisposition(type: 'inline' | 'attachment', fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}
