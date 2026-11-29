import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, FakeStorage, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let app: INestApplication;
let mail: FakeMail;
let storage: FakeStorage;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;
let id: string;

beforeAll(async () => ({ app, mail, storage } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  storage.objects.clear();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
  id = (await rina.post('/capsules', { title: 'Album' })).body.id;
});

const add = (who = rina, file = JPG, name = 'a.jpg') => who.uploadPost(`/capsules/${id}/photos`, 'file', file, name);
const seedPhotos = (n: number) =>
  query(
    `insert into photos (capsule_id, uploader_id, storage_path, mime_type, size_bytes)
     select c.id, c.owner_id, 'photos/' || c.id || '/seed-' || g || '.jpg', 'image/jpeg', 10 from capsules c, generate_series(1, $2::int) g where c.id = $1::uuid`,
    [id, n],
  );

describe('Upload to Drafts only', () => {
  it('stores a Photo privately; the uploader is the caller; the Draft lists it with a URL', async () => {
    const res = await add();
    expect(res.status).toBe(201);
    const key = `photos/${id}/${res.body.id}.jpg`;
    expect(storage.objects.has(key)).toBe(true);
    const [row] = await query<{ ok: boolean }>(
      `select p.uploader_id = (select id from users where email = 'rina@example.com') and p.storage_path = $2 as ok from photos p where p.id = $1`,
      [res.body.id, key],
    );
    expect(row.ok).toBe(true);
    expect((await rina.get(`/capsules/${id}`)).body.photos).toEqual([{ id: res.body.id, caption: null, description: null, url: `https://r2.test/${key}?expires=3600` }]);
  });

  it('Server rejects a file: type and size re-checked', async () => {
    expect((await add(rina, Buffer.from('GIF89a'), 'x.jpg')).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect((await add(rina, Buffer.concat([JPG, Buffer.alloc(10 * 1024 * 1024)]))).body.error.code).toBe('FILE_TOO_LARGE');
    expect(storage.objects.size).toBe(0);
  });

  it('only the Owner, only while Draft', async () => {
    expect((await add(sam)).body.error.code).toBe('CAPSULE_NOT_FOUND');
    await query(
      `update capsules set status = 'sealed', category = 'personal', cover_path = 'x', opening_date = current_date + 1,
         unlock_at = now() + interval '1 day', capsule_time_zone = 'UTC', sealed_at = now() where id = $1`,
      [id],
    );
    expect((await add()).body.error.code).toBe('NOT_DRAFT');
  });
});

describe('30-photo limit enforced on the server', () => {
  it('31st photo: the insert is rejected and its object deleted', async () => {
    await seedPhotos(30);
    const res = await add();
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PHOTO_LIMIT_REACHED');
    expect(storage.objects.size).toBe(0);
    await expect(seedPhotos(1)).rejects.toThrow('PHOTO_LIMIT_REACHED');
  });

  it('Two tabs race for the last slot: one wins, the loser leaves no object', async () => {
    await seedPhotos(29);
    const results = await Promise.all([add(), add()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(results.find((r) => r.status === 400)!.body.error.code).toBe('PHOTO_LIMIT_REACHED');
    expect(storage.objects.size).toBe(1);
    expect(await query('select 1 from photos where capsule_id = $1', [id])).toHaveLength(30);
  });
});

describe('Caption and description', () => {
  it('edits within limits while Draft; limits land on their field', async () => {
    const photo = (await add()).body.id;
    const res = await rina.patch(`/capsules/${id}/photos/${photo}`, { caption: 'Beach', description: 'Summer 2026' });
    expect(res.body).toMatchObject({ caption: 'Beach', description: 'Summer 2026' });
    expect((await rina.patch(`/capsules/${id}/photos/${photo}`, { caption: 'x'.repeat(151) })).body.error.details.fields).toEqual(['caption']);
    expect((await sam.patch(`/capsules/${id}/photos/${photo}`, { caption: 'x' })).body.error.code).toBe('CAPSULE_NOT_FOUND');
  });
});
