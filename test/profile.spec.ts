import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail } from './app.js';
import { truncateAll } from './db.js';

let app: INestApplication;
let mail: FakeMail;
let auth: { access: string; cookie: string };
const http = () => request(app.getHttpServer());
const cookieOf = (res: request.Response) => ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('tc_refresh='))?.split(';')[0];
const patch = (body: object) => http().patch('/profile').set('Authorization', `Bearer ${auth.access}`).send(body);
const me = async () => (await http().get('/profile').set('Authorization', `Bearer ${auth.access}`)).body;
const changePassword = (currentPassword: string, newPassword: string) =>
  http().post('/auth/password').set('Authorization', `Bearer ${auth.access}`).send({ currentPassword, newPassword });

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  await http().post('/auth/sign-up').send({ fullName: 'Rina', email: 'a@example.com', password: 'secret123', timeZone: 'Asia/Dhaka' });
  await http().post('/auth/verify').send({ token: new URL(mail.lastLink('a@example.com')!).searchParams.get('token') });
  const login = await http().post('/auth/login').send({ email: 'a@example.com', password: 'secret123' });
  auth = { access: login.body.accessToken, cookie: cookieOf(login)! };
});

describe('Editable profile', () => {
  it('Turn Reminders off; update name and Home Time Zone', async () => {
    const res = await patch({ fullName: 'Rina Das', remindersEnabled: false, homeTimeZone: 'Europe/London' });
    expect(res.status).toBe(200);
    expect(await me()).toMatchObject({ fullName: 'Rina Das', remindersEnabled: false, homeTimeZone: 'Europe/London' });
  });

  it('Email is not editable', async () => {
    const res = await patch({ email: 'b@example.com' });
    expect(res.status).toBe(400);
    expect((await me()).email).toBe('a@example.com');
  });

  it('rejects an unknown zone and an over-long name', async () => {
    expect((await patch({ homeTimeZone: 'Mars/Base' })).body.error.details).toEqual({ fields: ['homeTimeZone'] });
    expect((await patch({ fullName: 'x'.repeat(81) })).body.error.details).toEqual({ fields: ['fullName'] });
  });

  it('lists IANA zones for the picker', async () => {
    const zones: string[] = (await http().get('/time-zones').set('Authorization', `Bearer ${auth.access}`)).body;
    expect(zones).toEqual(expect.arrayContaining(['Asia/Dhaka', 'Europe/London', 'UTC']));
    expect(zones.some((z) => z.startsWith('posix/'))).toBe(false);
    expect([...zones].sort()).toEqual(zones);
  });
});

describe('Change password', () => {
  it('same and weak passwords get their own codes', async () => {
    expect((await changePassword('secret123', 'secret123')).body.error.code).toBe('SAME_PASSWORD');
    expect((await changePassword('secret123', 'abcdefgh')).body.error.code).toBe('WEAK_PASSWORD');
    expect((await changePassword('wrong1234', 'newpass456')).body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('a change revokes every session and signs this device in again', async () => {
    const res = await changePassword('secret123', 'newpass456');
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect((await http().post('/auth/refresh').set('Cookie', auth.cookie)).status).toBe(401);
    expect((await http().post('/auth/refresh').set('Cookie', cookieOf(res)!)).status).toBe(200);
    expect((await http().post('/auth/login').send({ email: 'a@example.com', password: 'newpass456' })).status).toBe(200);
  });
});
