import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { SUPER_ADMIN, createTestApp, signInSuperAdmin, type TestApp } from './helpers/testApp.js';

let test: TestApp | undefined;
afterEach(async () => {
  await test?.close();
  test = undefined;
});

async function setup() {
  test = await createTestApp();
  return test;
}

describe('admin sign-in', () => {
  it('keeps the dashboard API closed without a session', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/v1/admin/stats').expect(401);
    expect(res.body.error.code).toBe('not_signed_in');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('signs in with a secure session cookie and signs out again', async () => {
    const t = await setup();
    const agent = await signInSuperAdmin(t);

    const me = await agent.get('/api/v1/admin/session').expect(200);
    expect(me.body).toMatchObject({ email: SUPER_ADMIN.email, isSuperAdmin: true });

    await agent.delete('/api/v1/admin/session').expect(204);
    await agent.get('/api/v1/admin/session').expect(401);
  });

  it('sets an httpOnly, SameSite=Strict cookie and stores only a hash of the token', async () => {
    const t = await setup();
    await signInSuperAdmin(t);
    const res = await request(t.app).post('/api/v1/admin/session').send(SUPER_ADMIN).expect(200);

    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/gc_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);

    const token = /gc_session=([^;]+)/.exec(cookie)![1]!;
    const stored = await t.db.query<{ token_hash: string }>('SELECT token_hash FROM admin_sessions');
    expect(stored.length).toBeGreaterThan(0);
    expect(stored.map((row) => row.token_hash)).not.toContain(token);
  });

  it('rejects a wrong password without saying which part was wrong', async () => {
    const t = await setup();
    await signInSuperAdmin(t);
    const wrongPassword = await request(t.app)
      .post('/api/v1/admin/session')
      .send({ email: SUPER_ADMIN.email, password: 'not-the-password' })
      .expect(401);
    const unknownEmail = await request(t.app)
      .post('/api/v1/admin/session')
      .send({ email: 'nobody@geoconnect.test', password: 'not-the-password' })
      .expect(401);
    expect(wrongPassword.body.error).toEqual(unknownEmail.body.error);
  });

  it('limits repeated failed sign-ins for one email address', async () => {
    const t = await setup();
    const attempt = () =>
      request(t.app).post('/api/v1/admin/session').send({ email: 'target@geoconnect.test', password: 'guess' });
    for (let i = 0; i < 5; i += 1) await attempt().expect(401);
    const blocked = await attempt().expect(429);
    expect(blocked.body.error.code).toBe('rate_limited');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('refuses changes sent from another site', async () => {
    const t = await setup();
    const agent = await signInSuperAdmin(t);
    const res = await agent
      .post('/api/v1/admin/courses')
      .set('Origin', 'https://evil.example')
      .send({ code: 'GPH 101', title: 'Introduction', level: 100 })
      .expect(403);
    expect(res.body.error.code).toBe('cross_origin');
  });
});

describe('admin accounts', () => {
  it('lets the Super Admin add an admin, who can sign in but not manage accounts', async () => {
    const t = await setup();
    const superAgent = await signInSuperAdmin(t);
    const created = await superAgent
      .post('/api/v1/admin/admins')
      .send({ fullName: 'Ada Lovelace', email: 'Ada@GeoConnect.test', password: 'a-temporary-password' })
      .expect(201);
    expect(created.body).toMatchObject({ email: 'ada@geoconnect.test', isSuperAdmin: false, status: 'active' });

    const ada = request.agent(t.app);
    await ada.post('/api/v1/admin/session').send({ email: 'ada@geoconnect.test', password: 'a-temporary-password' }).expect(200);
    await ada.get('/api/v1/admin/stats').expect(200);
    const forbidden = await ada
      .post('/api/v1/admin/admins')
      .send({ fullName: 'Someone', email: 'someone@geoconnect.test', password: 'another-long-password' })
      .expect(403);
    expect(forbidden.body.error.code).toBe('forbidden');

    const duplicate = await superAgent
      .post('/api/v1/admin/admins')
      .send({ fullName: 'Ada again', email: 'ada@geoconnect.test', password: 'a-temporary-password' })
      .expect(409);
    expect(duplicate.body.error.fields.email).toBeTruthy();
  });

  it('suspending an admin signs them out and blocks sign-in until restored', async () => {
    const t = await setup();
    const superAgent = await signInSuperAdmin(t);
    const { body: account } = await superAgent
      .post('/api/v1/admin/admins')
      .send({ fullName: 'Grace Hopper', email: 'grace@geoconnect.test', password: 'a-temporary-password' })
      .expect(201);
    const grace = request.agent(t.app);
    const credentials = { email: 'grace@geoconnect.test', password: 'a-temporary-password' };
    await grace.post('/api/v1/admin/session').send(credentials).expect(200);

    await superAgent.patch(`/api/v1/admin/admins/${account.id}`).send({ status: 'suspended' }).expect(200);
    await grace.get('/api/v1/admin/session').expect(401);
    const blocked = await request(t.app).post('/api/v1/admin/session').send(credentials).expect(403);
    expect(blocked.body.error.code).toBe('account_suspended');

    await superAgent.patch(`/api/v1/admin/admins/${account.id}`).send({ status: 'active' }).expect(200);
    await request(t.app).post('/api/v1/admin/session').send(credentials).expect(200);
  });

  it('protects the Super Admin and the signed-in admin from suspension', async () => {
    const t = await setup();
    const superAgent = await signInSuperAdmin(t);
    const { body: me } = await superAgent.get('/api/v1/admin/session');
    const res = await superAgent.patch(`/api/v1/admin/admins/${me.id}`).send({ status: 'suspended' }).expect(400);
    expect(res.body.error.code).toBe('cannot_change_self');
  });

  it('resets another admin’s password and signs them out', async () => {
    const t = await setup();
    const superAgent = await signInSuperAdmin(t);
    const { body: account } = await superAgent
      .post('/api/v1/admin/admins')
      .send({ fullName: 'Marie Curie', email: 'marie@geoconnect.test', password: 'the-first-password' })
      .expect(201);
    const marie = request.agent(t.app);
    await marie.post('/api/v1/admin/session').send({ email: 'marie@geoconnect.test', password: 'the-first-password' });

    await superAgent.post(`/api/v1/admin/admins/${account.id}/password`).send({ password: 'short' }).expect(400);
    await superAgent
      .post(`/api/v1/admin/admins/${account.id}/password`)
      .send({ password: 'the-second-password' })
      .expect(204);

    await marie.get('/api/v1/admin/session').expect(401);
    await request(t.app)
      .post('/api/v1/admin/session')
      .send({ email: 'marie@geoconnect.test', password: 'the-first-password' })
      .expect(401);
    await request(t.app)
      .post('/api/v1/admin/session')
      .send({ email: 'marie@geoconnect.test', password: 'the-second-password' })
      .expect(200);
  });

  it('changes your own password and signs out other devices only', async () => {
    const t = await setup();
    const laptop = await signInSuperAdmin(t);
    const phone = request.agent(t.app);
    await phone.post('/api/v1/admin/session').send(SUPER_ADMIN).expect(200);

    const wrong = await laptop
      .post('/api/v1/admin/account/password')
      .send({ currentPassword: 'not-it', newPassword: 'a-brand-new-password' })
      .expect(400);
    expect(wrong.body.error.fields.currentPassword).toBeTruthy();

    await laptop
      .post('/api/v1/admin/account/password')
      .send({ currentPassword: SUPER_ADMIN.password, newPassword: 'a-brand-new-password' })
      .expect(204);
    await laptop.get('/api/v1/admin/session').expect(200);
    await phone.get('/api/v1/admin/session').expect(401);
  });
});

describe('site settings', () => {
  it('saves settings that the public site then shows', async () => {
    const t = await setup();
    const agent = await signInSuperAdmin(t);
    const settings = {
      universityName: 'Example University',
      departmentName: 'Department of Geophysics',
      contactEmail: 'geophysics@example.edu',
      contactPhone: '+234 800 000 0000',
      officeAddress: 'Faculty of Physical Sciences, Room 12',
      officeHours: 'Monday to Friday, 9:00 to 16:00',
    };
    await agent.put('/api/v1/admin/settings').send(settings).expect(200);
    const site = await request(t.app).get('/api/v1/site').expect(200);
    expect(site.body).toEqual(settings);

    const invalid = await agent.put('/api/v1/admin/settings').send({ ...settings, contactEmail: 'not-an-email' }).expect(400);
    expect(invalid.body.error.fields.contactEmail).toBeTruthy();
  });

  it('tells the dashboard the upload limits', async () => {
    const t = await setup();
    const agent = await signInSuperAdmin(t);
    const res = await agent.get('/api/v1/admin/limits').expect(200);
    expect(res.body).toEqual({ maxFileBytes: 256 * 1024, maxFiles: 20 });
  });
});
