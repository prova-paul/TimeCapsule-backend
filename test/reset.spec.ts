import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail } from './app.js';
import { query, truncateAll } from './db.js';

let app: INestApplication;
let mail: FakeMail;
const http = () => request(app.getHttpServer());
const EMAIL = 'a@example.com';

async function account() {
  await http().post('/auth/sign-up').send({ fullName: 'Rina', email: EMAIL, password: 'secret123', timeZone: 'UTC' });
  await http().post('/auth/verify').send({ token: new URL(mail.lastLink(EMAIL)!).searchParams.get('token') });
  const login = await http().post('/auth/login').send({ email: EMAIL, password: 'secret123' });
  return ([] as string[]).concat(login.headers['set-cookie']).find((c) => c.startsWith('tc_refresh='))!.split(';')[0];
}

async function resetToken() {
  await http().post('/auth/forgot').send({ email: EMAIL });
  const link = mail.lastLink(EMAIL)!;
  expect(link).toMatch(/^http:\/\/localhost:8788\/reset-password\?token=/);
  return new URL(link).searchParams.get('token');
}

const reset = (token: string | null, password = 'newpass456') => http().post('/auth/reset').send({ token, password });
const canLogin = async (password: string) => (await http().post('/auth/login').send({ email: EMAIL, password })).status === 200;

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  mail.sent = [];
});

describe('Password reset link valid for one hour', () => {
  it('Forgot password sends a link to Reset password; the new password works and the old one does not', async () => {
    await account();
    const token = await resetToken();
    expect((await reset(token)).status).toBe(204);
    expect(await canLogin('newpass456')).toBe(true);
    expect(await canLogin('secret123')).toBe(false);
  });

  it('an unknown email gets the same answer and no mail', async () => {
    const res = await http().post('/auth/forgot').send({ email: 'nobody@example.com' });
    expect(res.status).toBe(204);
    expect(mail.sent).toHaveLength(0);
  });

  it('Expired link: password not changed', async () => {
    await account();
    const token = await resetToken();
    const [{ hours }] = await query<{ hours: number }>(`select extract(epoch from expires_at - created_at) / 3600 as hours from auth_links where kind = 'reset'`);
    expect(Number(hours)).toBe(1);
    await query(`update auth_links set expires_at = now() - interval '1 second' where kind = 'reset'`);
    const res = await reset(token);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('LINK_EXPIRED');
    expect(await canLogin('secret123')).toBe(true);
  });

  it('the link works once', async () => {
    await account();
    const token = await resetToken();
    await reset(token);
    expect((await reset(token, 'another789')).body.error.code).toBe('LINK_EXPIRED');
  });

  it('a reset revokes all sessions', async () => {
    const cookie = await account();
    await reset(await resetToken());
    expect((await http().post('/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('weak or same password is refused and the link stays usable', async () => {
    await account();
    const token = await resetToken();
    expect((await reset(token, 'abcdefgh')).body.error.code).toBe('WEAK_PASSWORD');
    expect((await reset(token, 'secret123')).body.error.code).toBe('SAME_PASSWORD');
    expect((await reset(token)).status).toBe(204);
  });
});
