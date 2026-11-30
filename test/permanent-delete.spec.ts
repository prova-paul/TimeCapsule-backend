import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, FakeStorage, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let storage: FakeStorage;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;

beforeAll(async () => ({ app, mail, storage } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  storage.objects.clear();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
});

/** A Sealed Capsule to Sam with a cover and one Photo; Sam is linked and gets the sealed Notification. */
async function sealedWithFiles() {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title: 'Graduation Day', category: 'celebration', message: 'Hi', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.uploadPost(`/capsules/${body.id}/photos`, 'file', PNG, 'p.png');
  await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
  expect((await rina.post(`/capsules/${body.id}/seal`)).status).toBe(200);
  expect(storage.objects.size).toBe(2);
  return body.id as string;
}
const remove = (who: typeof rina, id: string, body?: object) => who.post(`/capsules/${id}/delete-permanently`, body);

describe('Permanent delete of a Sealed Capsule (#18)', () => {
  it('Missing second confirmation: 400 CONFIRMATION_REQUIRED and nothing is deleted', async () => {
    const id = await sealedWithFiles();
    for (const body of [{ confirmPermanent: false }, {}, undefined]) {
      const res = await remove(rina, id, body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CONFIRMATION_REQUIRED');
    }
    expect((await rina.get(`/capsules/${id}`)).status).toBe(200);
    expect(storage.objects.size).toBe(2);
  });

  it('Recipient loses access: the Capsule, its Notifications and its files are gone', async () => {
    const id = await sealedWithFiles();
    expect(await query('select 1 from notifications where capsule_id = $1', [id])).toHaveLength(1);
    expect((await remove(rina, id, { confirmPermanent: true })).status).toBe(204);
    expect((await sam.get(`/capsules/${id}`)).status).toBe(404);
    expect((await sam.get('/timeline')).body.items).toEqual([]);
    expect(await query('select 1 from notifications where capsule_id = $1', [id])).toHaveLength(0);
    expect(storage.objects.size).toBe(0);
  });

  it('only the Owner may delete: anyone else gets the same 404 and nothing changes', async () => {
    const id = await sealedWithFiles();
    const res = await remove(sam, id, { confirmPermanent: true });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('CAPSULE_NOT_FOUND');
    expect(storage.objects.size).toBe(2);
  });

  it('Owner cannot delete Sealed through the ordinary delete route', async () => {
    const id = await sealedWithFiles();
    expect((await rina.delete(`/capsules/${id}`)).body.error.code).toBe('NOT_DRAFT');
  });

  it('Retry after partial failure: files already gone are not an error and the row is deleted', async () => {
    const id = await sealedWithFiles();
    storage.objects.clear(); // the first attempt deleted the files, then the row delete failed
    expect((await remove(rina, id, { confirmPermanent: true })).status).toBe(204);
    expect((await rina.get(`/capsules/${id}`)).status).toBe(404);
  });
});
