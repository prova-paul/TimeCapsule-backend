import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, FakeMail } from './app.js';
import { truncateAll } from './db.js';

/** Hosted without a domain (ADR-0016): one service serves the web app at / and the API under /api, so the refresh cookie stays same-site. */
describe('Web app and API on one origin (WEB_DIR set)', () => {
  let app: INestApplication;
  let mail: FakeMail;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const web = mkdtempSync(join(tmpdir(), 'web-'));
    writeFileSync(join(web, 'index.html'), '<!doctype html><title>TimeCapsule</title>');
    writeFileSync(join(web, 'main.dart.js'), 'console.log(1)');
    // Copy of TimeCapsule-frontend's web/_headers (separate repo now); update it when that file changes.
    copyFileSync(new URL('./fixtures/_headers', import.meta.url), join(web, '_headers'));
    process.env.WEB_DIR = web;
    process.env.R2_ACCOUNT_ID = 'acc';
    process.env.R2_BUCKET = 'tc';
    ({ app, mail } = await buildApp());
    await truncateAll();
  });

  afterAll(async () => {
    delete process.env.WEB_DIR;
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_BUCKET;
    await app.close();
  });

  it('serves the app, its files, and every app route (deep links like /verify) as index.html', async () => {
    for (const path of ['/', '/timeline', '/verify?token=x', '/capsules/123']) {
      const res = await http().get(path);
      expect(res.status, path).toBe(200);
      expect(res.text, path).toContain('<title>TimeCapsule</title>');
    }
    expect((await http().get('/main.dart.js')).text).toBe('console.log(1)');
  });

  it('web pages carry the security headers of web/_headers, allowing this app and its R2 bucket only', async () => {
    const res = await http().get('/');
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("connect-src 'self' https://tc.acc.r2.cloudflarestorage.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('__');
  });

  it('the API lives under /api; unknown API paths stay JSON errors, never the app', async () => {
    expect([200, 503]).toContain((await http().get('/api/health')).status);
    const missing = await http().get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBeDefined();
  });

  it('the refresh cookie is scoped to /api/auth, so reload keeps the web session', async () => {
    await http().post('/api/auth/sign-up').send({ fullName: 'Rina Das', email: 'w@example.com', password: 'secret123', timeZone: 'Asia/Dhaka' });
    await http().post('/api/auth/verify').send({ token: new URL(mail.lastLink('w@example.com')!).searchParams.get('token') });
    const login = await http().post('/api/auth/login').send({ email: 'w@example.com', password: 'secret123' });
    const cookie = ([] as string[]).concat(login.headers['set-cookie'] ?? []).find((c) => c.startsWith('tc_refresh='))!;
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect((await http().post('/api/auth/refresh').set('Cookie', cookie.split(';')[0])).status).toBe(200);
  });
});
