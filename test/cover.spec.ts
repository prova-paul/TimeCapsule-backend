import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { detectImageType } from '../src/common/storage/image-type.js';
import { buildApp, FakeMail, FakeStorage, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);
const GIF = Buffer.from('GIF89a....');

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
  id = (await rina.post('/capsules', { title: 'Cover me' })).body.id;
});

const upload = (who: typeof rina, file: Buffer, name = 'photo.png') => who.upload(`/capsules/${id}/cover`, 'file', file, name);

describe('Draft cover image', () => {
  it('sniffs the real type, not the name', () => {
    expect(detectImageType(PNG)).toBe('png');
    expect(detectImageType(JPEG)).toBe('jpg');
    expect(detectImageType(WEBP)).toBe('webp');
    expect(detectImageType(GIF)).toBeUndefined();
  });

  it('stores the cover privately and returns a pre-signed URL', async () => {
    const res = await upload(rina, PNG);
    expect(res.status).toBe(200);
    expect([...storage.objects.keys()]).toEqual([`covers/${id}/cover.png`]);
    expect(res.body.coverUrl).toBe(`https://r2.test/covers/${id}/cover.png?expires=3600`);
    expect((await rina.get(`/capsules/${id}`)).body.coverUrl).toMatch(/cover\.png\?expires=3600$/);
  });

  it('replaces a cover', async () => {
    await upload(rina, PNG);
    const res = await upload(rina, JPEG, 'x.jpg');
    expect(res.body.coverUrl).toMatch(/cover\.jpg/);
    const [row] = await query<{ cover_path: string }>('select cover_path from capsules where id = $1', [id]);
    expect(row.cover_path).toBe(`covers/${id}/cover.jpg`);
  });

  it('GIF upload: rejected as FILE_TYPE_NOT_ALLOWED, nothing stored', async () => {
    const res = await upload(rina, GIF, 'pic.png');
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(storage.objects.size).toBe(0);
  });

  it('over 10 MB: FILE_TOO_LARGE, nothing stored', async () => {
    const res = await upload(rina, Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(storage.objects.size).toBe(0);
  });

  it('only the Owner, only while Draft', async () => {
    expect((await upload(sam, PNG)).body.error.code).toBe('CAPSULE_NOT_FOUND');
    await query(
      `update capsules set status = 'sealed', category = 'personal', cover_path = 'x', opening_date = current_date + 1,
         unlock_at = now() + interval '1 day', capsule_time_zone = 'UTC', sealed_at = now() where id = $1`,
      [id],
    );
    expect((await upload(rina, PNG)).body.error.code).toBe('NOT_DRAFT');
    expect(storage.objects.size).toBe(0);
  });
});
