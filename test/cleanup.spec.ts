import type { INestApplication } from '@nestjs/common';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CleanupOrphanFilesJob } from '../src/jobs/application/cleanup-orphan-files.job.js';
import { buildApp, FakeMail, FakeStorage, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]);
let app: INestApplication;
let mail: FakeMail;
let storage: FakeStorage;
let rina: Awaited<ReturnType<typeof signedIn>>;
const run = () => app.get(CleanupOrphanFilesJob).run();

beforeAll(async () => ({ app, mail, storage } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  storage.objects.clear();
  rina = await signedIn(app, mail, 'rina@example.com');
});

describe('Daily orphan-file cleanup', () => {
  it('Replaced cover: after 25 hours the old file goes, the current one stays', async () => {
    const id = (await rina.post('/capsules', { title: 'T' })).body.id;
    await rina.upload(`/capsules/${id}/cover`, 'file', PNG, 'a.png');
    await rina.upload(`/capsules/${id}/cover`, 'file', JPG, 'a.jpg');
    storage.age(25);
    await run();
    expect([...storage.objects.keys()]).toEqual([`covers/${id}/cover.jpg`]);
  });

  it('deleted Draft files are removed; referenced Photos and avatars stay', async () => {
    const gone = (await rina.post('/capsules', { title: 'Gone' })).body.id;
    await rina.upload(`/capsules/${gone}/cover`, 'file', PNG, 'c.png');
    await rina.uploadPost(`/capsules/${gone}/photos`, 'file', JPG, 'p.jpg');
    const kept = (await rina.post('/capsules', { title: 'Kept' })).body.id;
    const photo = (await rina.uploadPost(`/capsules/${kept}/photos`, 'file', JPG, 'p.jpg')).body.id;
    await rina.upload('/profile/avatar', 'file', PNG, 'me.png');
    await rina.delete(`/capsules/${gone}`);
    storage.age(25);
    await run();
    const keys = [...storage.objects.keys()];
    expect(keys).toContain(`photos/${kept}/${photo}.jpg`);
    expect(keys.some((k) => k.startsWith('avatars/'))).toBe(true);
    expect(keys.some((k) => k.includes(gone))).toBe(false);
  });

  it('files younger than 24 hours are kept, even without a row', async () => {
    await storage.put('photos/x/in-flight.jpg', JPG, 'image/jpeg');
    await run();
    expect(storage.objects.has('photos/x/in-flight.jpg')).toBe(true);
  });

  it('each run is recorded in job_runs', async () => {
    await run();
    const rows = await query<{ job_name: string; succeeded: boolean }>('select job_name, succeeded from job_runs');
    expect(rows).toEqual([{ job_name: 'cleanup-orphan-files', succeeded: true }]);
  });

  it('one advisory lock: a second instance skips while the first runs', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const holder = await pool.connect();
    await holder.query(`select pg_advisory_lock(hashtext('cleanup-orphan-files'))`);
    try {
      expect(await run()).toBe('skipped');
      expect(await query('select 1 from job_runs')).toHaveLength(0);
    } finally {
      await holder.query(`select pg_advisory_unlock(hashtext('cleanup-orphan-files'))`);
      holder.release();
      await pool.end();
    }
  });

  it('Cleanup cannot be triggered by any user request', async () => {
    for (const path of ['/jobs/cleanup-orphan-files', '/cleanup-orphan-files', '/jobs/cleanup']) {
      expect((await request(app.getHttpServer()).post(path)).status).toBe(404);
    }
  });
});
