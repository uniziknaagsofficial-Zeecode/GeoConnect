import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { metaForPath, renderHead } from '../server/seo.js';
import { createTestApp, eventually, samplePdf, signInSuperAdmin, type TestApp } from './helpers/testApp.js';

let test: TestApp | undefined;
afterEach(async () => {
  await test?.close();
  test = undefined;
});

type Agent = Awaited<ReturnType<typeof signInSuperAdmin>>;

async function setup() {
  test = await createTestApp();
  const agent = await signInSuperAdmin(test);
  return { ...test, agent };
}

async function createCourse(agent: Agent, input: Record<string, unknown> = {}) {
  const res = await agent
    .post('/api/v1/admin/courses')
    .send({ code: 'GPH 101', title: 'Introduction to Geophysics', level: 100, semester: 1, ...input })
    .expect(201);
  return res.body as { id: string; slug: string; code: string };
}

async function uploadPdf(agent: Agent, courseId: string, fileName = 'week-1-notes.pdf', title?: string) {
  const req = agent.post(`/api/v1/admin/courses/${courseId}/materials`).field('kind', 'notes');
  if (title) req.field('title', title);
  const res = await req.attach('files', await samplePdf(), { filename: fileName, contentType: 'application/pdf' }).expect(201);
  return res.body as { id: string; title: string; pageCount: number | null; viewUrl: string; downloadUrl: string }[];
}

describe('courses', () => {
  it('normalises the course code and lists the course on its level page', async () => {
    const { app, agent } = await setup();
    const course = await createCourse(agent, { code: 'gph101' });
    expect(course).toMatchObject({ code: 'GPH 101', slug: 'gph-101' });

    const level = await request(app).get('/api/v1/levels/100').expect(200);
    expect(level.body.courses.map((c: { code: string }) => c.code)).toEqual(['GPH 101']);
    const page = await request(app).get('/api/v1/courses/gph-101').expect(200);
    expect(page.body).toMatchObject({ code: 'GPH 101', title: 'Introduction to Geophysics', materials: [] });
  });

  it('explains invalid and duplicate course codes on the code field', async () => {
    const { agent } = await setup();
    const invalid = await agent.post('/api/v1/admin/courses').send({ code: 'Geophysics', title: 'Bad', level: 100 }).expect(400);
    expect(invalid.body.error.fields.code).toMatch(/GPH 101/);

    await createCourse(agent);
    const duplicate = await agent
      .post('/api/v1/admin/courses')
      .send({ code: 'GPH-101', title: 'Again', level: 100 })
      .expect(409);
    expect(duplicate.body.error.fields.code).toMatch(/already exists/);
  });

  it('edits and deletes a course, removing its files', async () => {
    const { app, agent, storage, db } = await setup();
    const course = await createCourse(agent);
    const [material] = await uploadPdf(agent, course.id);

    await agent
      .put(`/api/v1/admin/courses/${course.id}`)
      .send({ code: 'GPH 101', title: 'Physics of the Earth', description: 'Gravity and magnetism.', level: 100, semester: 2 })
      .expect(200);
    const page = await request(app).get('/api/v1/courses/gph-101').expect(200);
    expect(page.body).toMatchObject({ title: 'Physics of the Earth', semester: 2, description: 'Gravity and magnetism.' });

    const [{ storage_key: key }] = (await db.query<{ storage_key: string }>(
      'SELECT storage_key FROM materials WHERE id = $1',
      [material!.id],
    )) as [{ storage_key: string }];
    expect(storage.exists(key)).toBe(true);

    await agent.delete(`/api/v1/admin/courses/${course.id}`).expect(204);
    await request(app).get('/api/v1/courses/gph-101').expect(404);
    expect(storage.exists(key)).toBe(false);
  });
});

describe('PDF uploads', () => {
  it('stores several PDFs at once and reads their page counts', async () => {
    const { app, agent } = await setup();
    const course = await createCourse(agent);
    const res = await agent
      .post(`/api/v1/admin/courses/${course.id}/materials`)
      .field('kind', 'slides')
      .attach('files', await samplePdf('A', 2), { filename: 'Week_2-slides.pdf', contentType: 'application/pdf' })
      .attach('files', await samplePdf('B', 4), { filename: 'week-3-slides.pdf', contentType: 'application/pdf' })
      .expect(201);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((m: { pageCount: number }) => m.pageCount).sort()).toEqual([2, 4]);
    expect(res.body.map((m: { title: string }) => m.title)).toContain('Week 2 slides');

    const page = await request(app).get('/api/v1/courses/gph-101').expect(200);
    expect(page.body.materials).toHaveLength(2);
    expect(page.body.materials[0]).toMatchObject({ kind: 'slides', course: { code: 'GPH 101' } });
  });

  it('uses the typed title for a single upload', async () => {
    const { agent } = await setup();
    const course = await createCourse(agent);
    const [material] = await uploadPdf(agent, course.id, 'scan0001.pdf', 'Week 1: Gravity');
    expect(material!.title).toBe('Week 1: Gravity');
  });

  it('rejects files that are not PDFs, even when named .pdf', async () => {
    const { agent, storage } = await setup();
    const course = await createCourse(agent);
    const wrongType = await agent
      .post(`/api/v1/admin/courses/${course.id}/materials`)
      .attach('files', Buffer.from('hello'), { filename: 'notes.docx', contentType: 'application/msword' })
      .expect(415);
    expect(wrongType.body.error.code).toBe('not_a_pdf');

    const disguised = await agent
      .post(`/api/v1/admin/courses/${course.id}/materials`)
      .attach('files', Buffer.from('<html>not a pdf</html>'), { filename: 'notes.pdf', contentType: 'application/pdf' })
      .expect(415);
    expect(disguised.body.error.code).toBe('not_a_pdf');

    const { readdir } = await import('node:fs/promises');
    expect(await readdir(storage.tempDir)).toEqual([]);
  });

  it('rejects files over the upload limit', async () => {
    const { agent } = await setup();
    const course = await createCourse(agent);
    const big = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(300 * 1024, 32)]);
    const res = await agent
      .post(`/api/v1/admin/courses/${course.id}/materials`)
      .attach('files', big, { filename: 'huge.pdf', contentType: 'application/pdf' })
      .expect(413);
    expect(res.body.error.code).toBe('file_too_large');
  });

  it('only lets signed-in admins upload', async () => {
    const { app, agent } = await setup();
    const course = await createCourse(agent);
    await request(app)
      .post(`/api/v1/admin/courses/${course.id}/materials`)
      .attach('files', await samplePdf(), { filename: 'notes.pdf', contentType: 'application/pdf' })
      .expect(401);
  });

  it('renames, replaces and deletes a PDF', async () => {
    const { app, agent, db } = await setup();
    const course = await createCourse(agent);
    const [material] = await uploadPdf(agent, course.id);
    const id = material!.id;

    await request(app).get(`/files/${id}/download`).expect(200);
    await eventually(
      () => db.query<{ download_count: number }>('SELECT download_count FROM materials WHERE id = $1', [id]),
      (rows) => rows[0]?.download_count === 1,
    );

    const renamed = await agent.patch(`/api/v1/admin/materials/${id}`).send({ title: 'Week 1 notes (revised)', kind: 'handout' }).expect(200);
    expect(renamed.body).toMatchObject({ title: 'Week 1 notes (revised)', kind: 'handout' });

    const replaced = await agent
      .put(`/api/v1/admin/materials/${id}/file`)
      .attach('file', await samplePdf('New', 5), { filename: 'week-1-notes-v2.pdf', contentType: 'application/pdf' })
      .expect(200);
    expect(replaced.body).toMatchObject({ id, pageCount: 5, fileName: 'week-1-notes-v2.pdf', downloadCount: 1 });

    await agent.delete(`/api/v1/admin/materials/${id}`).expect(204);
    await request(app).get(`/files/${id}/view`).expect(404);
    const page = await request(app).get('/api/v1/courses/gph-101').expect(200);
    expect(page.body.materials).toEqual([]);
  });
});

describe('file serving', () => {
  it('serves previews inline and downloads as attachments, counting each once', async () => {
    const { app, agent, db } = await setup();
    const course = await createCourse(agent);
    const [material] = await uploadPdf(agent, course.id, 'week-1-notes.pdf');
    const id = material!.id;

    const view = await request(app).get(`/files/${id}/view`).expect(200);
    expect(view.headers['content-type']).toBe('application/pdf');
    expect(view.headers['content-disposition']).toMatch(/^inline/);
    expect(view.headers['accept-ranges']).toBe('bytes');
    expect(view.headers['x-robots-tag']).toBe('noindex');

    // The PDF viewer's follow-up range requests must not count as extra views.
    const part = await request(app).get(`/files/${id}/view`).set('Range', 'bytes=100-199').expect(206);
    expect(part.headers['content-length']).toBe('100');

    const download = await request(app).get(`/files/${id}/download`).expect(200);
    expect(download.headers['content-disposition']).toMatch(/^attachment; filename="week-1-notes\.pdf"/);

    const counts = await eventually(
      () =>
        db.query<{ view_count: number; download_count: number; events: number }>(
          `SELECT view_count, download_count, (SELECT count(*)::int FROM material_events WHERE material_id = $1) AS events
           FROM materials WHERE id = $1`,
          [id],
        ),
      (rows) => rows[0]?.events === 2,
    );
    expect(counts[0]).toEqual({ view_count: 1, download_count: 1, events: 2 });
  });

  it('does not count admins opening their own files', async () => {
    const { app, agent, db } = await setup();
    const course = await createCourse(agent);
    const [material] = await uploadPdf(agent, course.id);
    const id = material!.id;

    await agent.get(`/files/${id}/view`).expect(200);
    await agent.get(`/files/${id}/download`).expect(200);
    await request(app).get(`/files/${id}/view`).expect(200);

    const counts = await eventually(
      () => db.query<{ view_count: number; download_count: number }>('SELECT view_count, download_count FROM materials WHERE id = $1', [id]),
      (rows) => rows[0]?.view_count === 1,
    );
    await new Promise((resolve) => setTimeout(resolve, 150));
    const [after] = await db.query<{ view_count: number; download_count: number }>(
      'SELECT view_count, download_count FROM materials WHERE id = $1',
      [id],
    );
    expect(counts[0]).toEqual({ view_count: 1, download_count: 0 });
    expect(after).toEqual({ view_count: 1, download_count: 0 });
  });

  it('shows a helpful page for missing files', async () => {
    const { app } = await setup();
    const res = await request(app).get('/files/2b9f5a60-1f0f-4f4e-9a59-7d1c1d6f0a11/view').expect(404);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toMatch(/Report a broken link/);
    await request(app).get('/files/not-a-uuid/download').expect(404);
  });
});

describe('search', () => {
  it('finds courses by code (with or without the space), title and material name, with a level filter', async () => {
    const { app, agent } = await setup();
    const intro = await createCourse(agent);
    await createCourse(agent, { code: 'GPH 301', title: 'Seismic Refraction and Reflection', level: 300 });
    await uploadPdf(agent, intro.id, 'gravity-anomalies.pdf', 'Gravity anomalies handout');

    const byCode = await request(app).get('/api/v1/search').query({ q: 'gph301' }).expect(200);
    expect(byCode.body.courses.map((c: { code: string }) => c.code)).toEqual(['GPH 301']);
    expect(byCode.headers['cache-control']).toBe('no-store');

    const byTitle = await request(app).get('/api/v1/search').query({ q: 'seismic' }).expect(200);
    expect(byTitle.body.courses.map((c: { code: string }) => c.code)).toEqual(['GPH 301']);

    const byMaterial = await request(app).get('/api/v1/search').query({ q: 'gravity anomalies' }).expect(200);
    expect(byMaterial.body.materials.map((m: { title: string }) => m.title)).toEqual(['Gravity anomalies handout']);

    const filtered = await request(app).get('/api/v1/search').query({ q: 'GPH', level: 300 }).expect(200);
    expect(filtered.body.courses.map((c: { code: string }) => c.code)).toEqual(['GPH 301']);

    await request(app).get('/api/v1/search').query({ q: 'GPH', level: 500 }).expect(400);
  });
});

describe('dashboard statistics', () => {
  it('summarises downloads, previews, levels and the most used documents', async () => {
    const { app, agent, db } = await setup();
    const course = await createCourse(agent, { code: 'GPH 201', title: 'Elements of Seismology', level: 200 });
    const [material] = await uploadPdf(agent, course.id);
    const id = material!.id;
    await request(app).get(`/files/${id}/download`).expect(200);
    await request(app).get(`/files/${id}/download`).expect(200);
    await request(app).get(`/files/${id}/view`).expect(200);
    await eventually(
      () => db.query<{ n: number }>('SELECT count(*)::int AS n FROM material_events'),
      (rows) => rows[0]?.n === 3,
    );

    const { body: stats } = await agent.get('/api/v1/admin/stats').expect(200);
    expect(stats.totals).toMatchObject({ courses: 1, materials: 1, downloads: 2, views: 1, openReports: 0 });
    expect(stats.last30Days).toEqual({ downloads: 2, views: 1 });
    expect(stats.daily).toHaveLength(30);
    expect(stats.daily.at(-1)).toMatchObject({ downloads: 2, views: 1 });
    expect(stats.byLevel.map((row: { level: number }) => row.level)).toEqual([100, 200, 300, 400]);
    expect(stats.byLevel[1]).toMatchObject({ level: 200, courses: 1, materials: 1, downloads: 2 });
    expect(stats.topMaterials[0]).toMatchObject({ id, courseId: course.id, downloads: 2, views: 1, course: { code: 'GPH 201' } });
  });
});

describe('student reports', () => {
  it('accepts a report, shows it to admins and lets them resolve it', async () => {
    const { app, agent } = await setup();
    await request(app)
      .post('/api/v1/reports')
      .send({ kind: 'missing_material', courseCode: 'GPH 204', message: 'The week 3 handout is not on the site.', name: '', email: '' })
      .expect(201);

    const { body: open } = await agent.get('/api/v1/admin/reports').query({ status: 'open' }).expect(200);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ kind: 'missing_material', courseCode: 'GPH 204', status: 'open', reporterEmail: null });

    await agent.patch(`/api/v1/admin/reports/${open[0].id}`).send({ status: 'resolved' }).expect(204);
    const { body: stillOpen } = await agent.get('/api/v1/admin/reports').query({ status: 'open' }).expect(200);
    expect(stillOpen).toEqual([]);
    const { body: resolved } = await agent.get('/api/v1/admin/reports').query({ status: 'resolved' }).expect(200);
    expect(resolved[0].resolvedAt).toBeTruthy();
  });

  it('validates the message and quietly drops spam caught by the honeypot', async () => {
    const { app, agent } = await setup();
    const short = await request(app).post('/api/v1/reports').send({ kind: 'other', message: 'bad' }).expect(400);
    expect(short.body.error.fields.message).toBeTruthy();

    await request(app)
      .post('/api/v1/reports')
      .send({ kind: 'other', message: 'Buy cheap things at my site today!', website: 'https://spam.example' })
      .expect(201);
    const { body: reports } = await agent.get('/api/v1/admin/reports').expect(200);
    expect(reports).toEqual([]);
  });

  it('keeps reports away from students', async () => {
    const { app } = await setup();
    await request(app).get('/api/v1/admin/reports').expect(401);
  });
});

describe('search engines', () => {
  it('publishes robots.txt and a sitemap with every course', async () => {
    const { app, agent } = await setup();
    await createCourse(agent);

    const robots = await request(app).get('/robots.txt').expect(200);
    expect(robots.text).toMatch(/Disallow: \/admin/);
    expect(robots.text).toMatch(/Sitemap: https:\/\/geoconnect\.test\/sitemap\.xml/);

    const sitemap = await request(app).get('/sitemap.xml').expect(200);
    expect(sitemap.headers['content-type']).toMatch(/xml/);
    expect(sitemap.text).toContain('<loc>https://geoconnect.test/courses/gph-101</loc>');
    expect(sitemap.text).toContain('<loc>https://geoconnect.test/levels/300</loc>');
  });

  it('renders page titles, canonical links and noindex where needed', async () => {
    const { db, agent } = await setup();
    await createCourse(agent);

    const course = await metaForPath(db, '/courses/gph-101');
    expect(course).toMatchObject({ status: 200, canonicalPath: '/courses/gph-101' });
    expect(course.title).toMatch(/GPH 101/);
    expect(course.jsonLd).toMatchObject({ '@type': 'Course', courseCode: 'GPH 101' });
    const head = renderHead(course, 'https://geoconnect.test');
    expect(head).toContain('<link rel="canonical" href="https://geoconnect.test/courses/gph-101"');
    expect(head).toContain('<meta property="og:image" content="https://geoconnect.test/social-card.jpg" />');

    expect(await metaForPath(db, '/references')).toMatchObject({ status: 200, canonicalPath: '/references' });
    expect(await metaForPath(db, '/courses/does-not-exist')).toMatchObject({ status: 404, canonicalPath: null });
    expect(await metaForPath(db, '/levels/700')).toMatchObject({ status: 404 });
    const admin = await metaForPath(db, '/admin/courses');
    expect(admin.canonicalPath).toBeNull();
    expect(renderHead(admin, 'https://geoconnect.test')).toContain('noindex');
  });
});
