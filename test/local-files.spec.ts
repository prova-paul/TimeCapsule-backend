import type { INestApplication } from '@nestjs/common';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LocalFileStorage } from '../src/common/storage/local-file-storage.js';
import { buildApp, FakeMail, signedIn } from './app.js';
import { truncateAll } from './db.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let storage: LocalFileStorage;

beforeAll(async () => {
  storage = new LocalFileStorage(await mkdtemp(join(tmpdir(), 'tc-files-')), 'http://localhost:3000', 'test-secret');
  ({ app, mail } = await buildApp({ storage }));
});
afterAll(() => app.close());
beforeEach(truncateAll);

const fetchPath = (url: string) => {
  const u = new URL(url);
  return request(app.getHttpServer()).get(u.pathname + u.search);
};

describe('Local file storage (localhost stand-in for R2)', () => {
  it('serves an uploaded avatar through its signed URL', async () => {
    const rina = await signedIn(app, mail, 'rina@example.com');
    await rina.upload('/profile/avatar', 'file', PNG, 'me.png').expect(200);
    const url = (await rina.get('/profile')).body.avatarUrl as string;
    expect(url).toMatch(/^http:\/\/localhost:3000\/local-files\//);

    const res = await fetchPath(url).buffer(true).expect(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(res.body as Buffer, PNG)).toBe(0);
  });

  it('refuses a tampered or expired link', async () => {
    await storage.put('covers/c1/cover.png', PNG, 'image/png');
    const url = new URL(await storage.signedGetUrl('covers/c1/cover.png'));
    url.searchParams.set('sig', 'forged');
    await fetchPath(url.toString()).expect(404);

    url.searchParams.set('exp', String(Math.floor(Date.now() / 1000) - 1));
    url.searchParams.set('sig', storage.sign('covers/c1/cover.png', url.searchParams.get('exp')!));
    await fetchPath(url.toString()).expect(404);
  });

  it('lists by prefix, deletes, and rejects keys that leave the folder', async () => {
    await storage.put('photos/c1/p1.png', PNG, 'image/png');
    await storage.put('avatars/u1/avatar.png', PNG, 'image/png');
    expect((await storage.list('photos/')).map((o) => o.key)).toEqual(['photos/c1/p1.png']);
    await storage.delete('photos/c1/p1.png');
    expect(await storage.list('photos/')).toEqual([]);
    await expect(storage.put('../escape.png', PNG, 'image/png')).rejects.toThrow();
  });
});
