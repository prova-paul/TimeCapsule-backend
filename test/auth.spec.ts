import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail } from './app.js';
import { query, truncateAll } from './db.js';

const PASSWORD = 'secret123';
let app: INestApplication;
let mail: FakeMail;
const http = () => request(app.getHttpServer());

const signUp = (email: string, extra: object = {}) =>
  http().post('/auth/sign-up').send({ fullName: 'Rina Das', email, password: PASSWORD, timeZone: 'Asia/Dhaka', ...extra });
const tokenFrom = (link?: string) => new URL(link!).searchParams.get('token');
const verify = (email: string) => http().post('/auth/verify').send({ token: tokenFrom(mail.lastLink(email)) });
const login = (email: string, password = PASSWORD) => http().post('/auth/login').send({ email, password });
const cookieOf = (res: request.Response) => ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('tc_refresh='));

async function verifiedUser(email: string) {
  await signUp(email);
  await verify(email);
  const res = await login(email);
  return { access: res.body.accessToken as string, cookie: cookieOf(res)!.split(';')[0] };
}

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  mail.sent = [];
});

describe('Sign up and verify before login', () => {
  it('New profile: browser zone and reminders on; a verify link to the app is emailed', async () => {
    const res = await signUp('Rina@Example.com');
    expect(res.status).toBe(204);
    const [profile] = await query<{ full_name: string; home_time_zone: string; reminders_enabled: boolean }>(
      'select p.* from profiles p join users u on u.id = p.id where u.email = $1',
      ['rina@example.com'],
    );
    expect(profile).toMatchObject({ full_name: 'Rina Das', home_time_zone: 'Asia/Dhaka', reminders_enabled: true });
    expect(mail.lastLink('rina@example.com')).toMatch(/^http:\/\/localhost:8788\/verify\?token=/);
  });

  it('rejects a zone that is not in pg_timezone_names', async () => {
    const res = await signUp('a@example.com', { timeZone: 'Mars/Olympus' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['timeZone'] } });
  });

  it('Weak password: abcdefgh is refused', async () => {
    const res = await signUp('a@example.com', { password: 'abcdefgh' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WEAK_PASSWORD');
  });

  it('Unverified login refused: no session', async () => {
    await signUp('a@example.com');
    const res = await login('a@example.com');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(cookieOf(res)).toBeUndefined();
  });

  it('a verify link works once; signing up again unverified sends a fresh link', async () => {
    await signUp('a@example.com');
    const first = tokenFrom(mail.lastLink('a@example.com'));
    await signUp('a@example.com');
    expect(mail.sent).toHaveLength(2);
    expect((await http().post('/auth/verify').send({ token: first })).status).toBe(204);
    const again = await http().post('/auth/verify').send({ token: first });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('LINK_EXPIRED');
  });

  it('an expired verify link is refused', async () => {
    await signUp('a@example.com');
    await query(`update auth_links set expires_at = now() - interval '1 second'`);
    const res = await verify('a@example.com');
    expect(res.body.error.code).toBe('LINK_EXPIRED');
  });

  it('signing up with a verified email sends nothing and reveals nothing', async () => {
    await verifiedUser('a@example.com');
    mail.sent = [];
    const res = await signUp('a@example.com');
    expect(res.status).toBe(204);
    expect(mail.sent).toHaveLength(0);
  });
});

describe('Auth errors are clear and separate', () => {
  it('Wrong password and Unknown email give the same answer', async () => {
    await verifiedUser('a@example.com');
    const wrong = await login('a@example.com', 'wrongpass1');
    const unknown = await login('nobody@example.com');
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

});

describe('Session handling', () => {
  it('login sets the refresh cookie HttpOnly, Secure, SameSite=Strict on /auth', async () => {
    await signUp('a@example.com');
    await verify('a@example.com');
    const cookie = cookieOf(await login('a@example.com'))!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/auth/);
  });

  it('a protected route needs the access token', async () => {
    const { access } = await verifiedUser('a@example.com');
    expect((await http().get('/profile')).body.error.code).toBe('SESSION_EXPIRED');
    const me = await http().get('/profile').set('Authorization', `Bearer ${access}`);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ fullName: 'Rina Das', email: 'a@example.com', homeTimeZone: 'Asia/Dhaka', remindersEnabled: true });
  });

  it('Expired access token: refresh rotates the cookie; reusing a retired one revokes all sessions', async () => {
    const { cookie } = await verifiedUser('a@example.com');
    const r1 = await http().post('/auth/refresh').set('Cookie', cookie);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    const next = cookieOf(r1)!.split(';')[0];
    expect(next).not.toBe(cookie);

    await query(`update refresh_tokens set revoked_at = now() - interval '1 minute' where revoked_at is not null`);
    const reuse = await http().post('/auth/refresh').set('Cookie', cookie);
    expect(reuse.body.error.code).toBe('SESSION_EXPIRED');
    expect((await http().post('/auth/refresh').set('Cookie', next)).status).toBe(401);
  });

  it('two tabs refreshing at once: the late one fails quietly, the session survives', async () => {
    const { cookie } = await verifiedUser('a@example.com');
    const first = await http().post('/auth/refresh').set('Cookie', cookie);
    const late = await http().post('/auth/refresh').set('Cookie', cookie);
    expect(late.status).toBe(401);
    expect((await http().post('/auth/refresh').set('Cookie', cookieOf(first)!.split(';')[0])).status).toBe(200);
  });

  it('Refresh fails without a cookie', async () => {
    const res = await http().post('/auth/refresh');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('log out revokes the device token and clears the cookie', async () => {
    const { cookie } = await verifiedUser('a@example.com');
    const out = await http().post('/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(204);
    expect(cookieOf(out)).toMatch(/tc_refresh=;/);
    expect((await http().post('/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });
});

describe('Native clients keep the refresh token in the body (ADR-0015)', () => {
  const native = (req: request.Test) => req.set('X-Client', 'native');
  async function nativeUser(email: string) {
    await signUp(email);
    await verify(email);
    const res = await native(login(email));
    return { res, access: res.body.accessToken as string, refresh: res.body.refreshToken as string };
  }

  it('web login never puts the refresh token in the body', async () => {
    await signUp('a@example.com');
    await verify('a@example.com');
    expect((await login('a@example.com')).body.refreshToken).toBeUndefined();
  });

  it('native login returns the refresh token in the body and sets no cookie', async () => {
    const { res, refresh } = await nativeUser('a@example.com');
    expect(res.status).toBe(200);
    expect(refresh).toBeTruthy();
    expect(cookieOf(res)).toBeUndefined();
  });

  it('native refresh rotates the body token; reusing the old one fails', async () => {
    const { refresh } = await nativeUser('a@example.com');
    const r1 = await native(http().post('/auth/refresh')).send({ refreshToken: refresh });
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    expect(r1.body.refreshToken).toBeTruthy();
    expect(r1.body.refreshToken).not.toBe(refresh);
    expect(cookieOf(r1)).toBeUndefined();
    expect((await native(http().post('/auth/refresh')).send({ refreshToken: refresh })).status).toBe(401);
  });

  it('native refresh without a token fails like the web one', async () => {
    const res = await native(http().post('/auth/refresh')).send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('native log out revokes the body token', async () => {
    const { refresh } = await nativeUser('a@example.com');
    expect((await native(http().post('/auth/logout')).send({ refreshToken: refresh })).status).toBe(204);
    expect((await native(http().post('/auth/refresh')).send({ refreshToken: refresh })).status).toBe(401);
  });

  it('native password change returns the new refresh token in the body', async () => {
    const { access, refresh } = await nativeUser('a@example.com');
    const res = await native(http().post('/auth/password').set('Authorization', `Bearer ${access}`)).send({ currentPassword: PASSWORD, newPassword: 'newsecret123' });
    expect(res.status).toBe(200);
    expect(res.body.refreshToken).toBeTruthy();
    expect(cookieOf(res)).toBeUndefined();
    expect((await native(http().post('/auth/refresh')).send({ refreshToken: refresh })).status).toBe(401);
    expect((await native(http().post('/auth/refresh')).send({ refreshToken: res.body.refreshToken })).status).toBe(200);
  });
});

describe('Database lockdown (ADR-0012)', () => {
  it.skipIf(!process.env.CREATE_SUPABASE_ROLES)('Supabase API roles cannot read any table', async () => {
    const [row] = await query<{ ok: boolean }>(
      `select bool_or(has_table_privilege(r, 'public.users', 'select') or has_table_privilege(r, 'public.profiles', 'select')) as ok
       from unnest(array['anon', 'authenticated', 'service_role']) r`,
    );
    expect(row.ok).toBe(false);
  });
});

// Last: once tripped, the throttler blocks the route for a minute.
describe('Auth rate limits', () => {
  it('Auth rate limit returns AUTH_RATE_LIMITED, not the AI code', async () => {
    process.env.RATE_LIMIT = '2';
    try {
      const codes = [];
      for (let i = 0; i < 3; i++) codes.push((await login('x@example.com')).body.error.code);
      expect(codes.at(-1)).toBe('AUTH_RATE_LIMITED');
    } finally {
      process.env.RATE_LIMIT = '1000';
    }
  });
});
