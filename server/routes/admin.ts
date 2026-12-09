import { Router, type CookieOptions, type RequestHandler } from 'express';
import { REPORT_STATUSES, type ReportStatus } from '../../shared/types.js';
import type { AppContext } from '../app.js';
import { HttpError, asyncHandler, parse } from '../http.js';
import { createRateLimiter } from '../rateLimit.js';
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  authenticate,
  changePassword,
  createAdmin,
  createSession,
  deleteSession,
  findSession,
  listAdmins,
  resetAdminPassword,
  setAdminStatus,
} from '../services/auth.js';
import { createCourse, deleteCourse, getAdminCourse, listCourses, updateCourse } from '../services/courses.js';
import { addMaterials, deleteMaterial, replaceMaterialFile, updateMaterial } from '../services/materials.js';
import { listReports, setReportStatus } from '../services/reports.js';
import { getSettings, saveSettings } from '../services/settings.js';
import { getAdminStats } from '../services/stats.js';
import { MAX_FILES_PER_UPLOAD, discardTempFiles, pdfUploader, uploadedFiles } from '../storage/uploads.js';
import {
  adminCreate,
  adminUpdate,
  courseInput,
  levelParam,
  loginInput,
  materialUpdate,
  passwordChange,
  passwordReset,
  reportUpdate,
  settingsInput,
  uploadFields,
  uuidParam,
} from '../validation.js';

export function adminRouter(ctx: AppContext): Router {
  const router = Router();
  const { db, storage, logger } = ctx;
  const upload = pdfUploader(storage, ctx.options.maxUploadBytes);

  // Failed sign-ins: at most 10 per IP and 5 per email address every 15 minutes.
  const ipLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
  const emailLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: ctx.options.production,
    path: '/',
  };

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Defence against cross-site requests on top of the SameSite cookie: a browser
  // always sends Origin on POST/PATCH/PUT/DELETE, and it must be this site.
  router.use((req, _res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    const origin = req.get('origin');
    if (origin) {
      let host: string | undefined;
      try {
        host = new URL(origin).host;
      } catch {
        host = undefined;
      }
      if (host !== req.get('host')) {
        return next(new HttpError(403, 'cross_origin', 'Cross-site requests are not allowed.'));
      }
    }
    next();
  });

  // ---------- Sign in / out ----------

  router.post(
    '/session',
    asyncHandler(async (req, res) => {
      const { email, password } = parse(loginInput, req.body);
      const ipKey = req.ip ?? 'unknown';
      for (const check of [ipLimiter.hit(ipKey), emailLimiter.hit(email)]) {
        if (!check.allowed) {
          res.set('Retry-After', String(check.retryAfterSeconds));
          throw new HttpError(
            429,
            'rate_limited',
            `Too many sign-in attempts. Try again in ${Math.ceil(check.retryAfterSeconds / 60)} minutes.`,
          );
        }
      }
      const admin = await authenticate(db, email, password);
      emailLimiter.reset(email);
      const session = await createSession(db, admin, req.get('user-agent'));
      res.cookie(SESSION_COOKIE, session.token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
      res.json(admin);
    }),
  );

  const requireAdmin: RequestHandler = asyncHandler(async (req, _res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const admin = typeof token === 'string' && token ? await findSession(db, token) : null;
    if (!admin || typeof token !== 'string') {
      throw new HttpError(401, 'not_signed_in', 'Please sign in to continue.');
    }
    req.admin = admin;
    req.sessionToken = token;
    next();
  });

  const requireSuperAdmin: RequestHandler = (req, _res, next) => {
    if (!req.admin?.isSuperAdmin) {
      next(new HttpError(403, 'forbidden', 'Only the Super Admin can manage admin accounts.'));
      return;
    }
    next();
  };

  router.use(requireAdmin);
  const actor = (req: Express.Request) => req.admin!;

  router.get('/session', (req, res) => {
    res.json(actor(req));
  });

  router.delete(
    '/session',
    asyncHandler(async (req, res) => {
      await deleteSession(db, req.sessionToken!);
      res.clearCookie(SESSION_COOKIE, cookieOptions);
      res.status(204).end();
    }),
  );

  router.post(
    '/account/password',
    asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = parse(passwordChange, req.body);
      await changePassword(db, actor(req), currentPassword, newPassword, req.sessionToken!);
      res.status(204).end();
    }),
  );

  // ---------- Dashboard ----------

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      res.json(await getAdminStats(db));
    }),
  );

  router.get('/limits', (_req, res) => {
    res.json({ maxFileBytes: ctx.options.maxUploadBytes, maxFiles: MAX_FILES_PER_UPLOAD });
  });

  // ---------- Courses ----------

  router.get(
    '/courses',
    asyncHandler(async (req, res) => {
      const level = req.query.level ? parse(levelParam, req.query.level) : null;
      const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
      res.json(await listCourses(db, { level, q }));
    }),
  );

  router.post(
    '/courses',
    asyncHandler(async (req, res) => {
      const input = parse(courseInput, req.body);
      res.status(201).json(await createCourse(db, input, actor(req).id));
    }),
  );

  router.get(
    '/courses/:id',
    asyncHandler(async (req, res) => {
      res.json(await getAdminCourse(db, parse(uuidParam, req.params.id)));
    }),
  );

  router.put(
    '/courses/:id',
    asyncHandler(async (req, res) => {
      const id = parse(uuidParam, req.params.id);
      const input = parse(courseInput, req.body);
      res.json(await updateCourse(db, id, input, actor(req).id));
    }),
  );

  router.delete(
    '/courses/:id',
    asyncHandler(async (req, res) => {
      const keys = await deleteCourse(db, parse(uuidParam, req.params.id), actor(req).id);
      await Promise.all(
        keys.map((key) => storage.remove(key).catch((error) => logger.error(`Could not delete ${key}`, error))),
      );
      res.status(204).end();
    }),
  );

  // ---------- Materials ----------

  router.post(
    '/courses/:id/materials',
    upload.array('files'),
    asyncHandler(async (req, res) => {
      const files = uploadedFiles(req.files);
      try {
        const courseId = parse(uuidParam, req.params.id);
        if (files.length === 0) throw new HttpError(400, 'no_files', 'Choose at least one PDF to upload.');
        const options = parse(uploadFields, req.body);
        res.status(201).json(await addMaterials(db, storage, courseId, files, options, actor(req).id));
      } finally {
        await discardTempFiles(files);
      }
    }),
  );

  router.patch(
    '/materials/:id',
    asyncHandler(async (req, res) => {
      const id = parse(uuidParam, req.params.id);
      const changes = parse(materialUpdate, req.body);
      res.json(await updateMaterial(db, id, changes, actor(req).id));
    }),
  );

  router.put(
    '/materials/:id/file',
    upload.single('file'),
    asyncHandler(async (req, res) => {
      const file = req.file;
      try {
        const id = parse(uuidParam, req.params.id);
        if (!file) throw new HttpError(400, 'no_files', 'Choose a PDF to upload.');
        res.json(await replaceMaterialFile(db, storage, id, file, actor(req).id, logger));
      } finally {
        if (file) await discardTempFiles([file]);
      }
    }),
  );

  router.delete(
    '/materials/:id',
    asyncHandler(async (req, res) => {
      await deleteMaterial(db, storage, parse(uuidParam, req.params.id), actor(req).id, logger);
      res.status(204).end();
    }),
  );

  // ---------- Reports ----------

  router.get(
    '/reports',
    asyncHandler(async (req, res) => {
      const status = REPORT_STATUSES.includes(req.query.status as ReportStatus)
        ? (req.query.status as ReportStatus)
        : null;
      res.json(await listReports(db, status));
    }),
  );

  router.patch(
    '/reports/:id',
    asyncHandler(async (req, res) => {
      const { status } = parse(reportUpdate, req.body);
      await setReportStatus(db, parse(uuidParam, req.params.id), status, actor(req).id);
      res.status(204).end();
    }),
  );

  // ---------- Settings ----------

  router.get(
    '/settings',
    asyncHandler(async (_req, res) => {
      res.json(await getSettings(db));
    }),
  );

  router.put(
    '/settings',
    asyncHandler(async (req, res) => {
      const settings = parse(settingsInput, req.body);
      res.json(await saveSettings(db, settings, actor(req).id));
    }),
  );

  // ---------- Admin accounts ----------

  router.get(
    '/admins',
    asyncHandler(async (_req, res) => {
      res.json(await listAdmins(db));
    }),
  );

  router.post(
    '/admins',
    requireSuperAdmin,
    asyncHandler(async (req, res) => {
      const input = parse(adminCreate, req.body);
      res.status(201).json(await createAdmin(db, input, actor(req)));
    }),
  );

  router.patch(
    '/admins/:id',
    requireSuperAdmin,
    asyncHandler(async (req, res) => {
      const { status } = parse(adminUpdate, req.body);
      res.json(await setAdminStatus(db, parse(uuidParam, req.params.id), status, actor(req)));
    }),
  );

  router.post(
    '/admins/:id/password',
    requireSuperAdmin,
    asyncHandler(async (req, res) => {
      const { password } = parse(passwordReset, req.body);
      await resetAdminPassword(db, parse(uuidParam, req.params.id), password, actor(req));
      res.status(204).end();
    }),
  );

  return router;
}
