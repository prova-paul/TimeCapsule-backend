import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';
import { moveUnlockAt } from './time-travel.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;
let eve: Awaited<ReturnType<typeof signedIn>>;

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
  eve = await signedIn(app, mail, 'eve@example.com', 'Eve');
});

/** Rina seals "Graduation Day" to Sam (already a user, so he is linked at sealing). */
async function sealedToSam() {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title: 'Graduation Day', category: 'celebration', message: 'Dear Sam', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
  expect((await rina.post(`/capsules/${body.id}/seal`)).status).toBe(200);
  return body.id as string;
}

describe('Capsule Details: Locked view (#16)', () => {
  it('Locked view: the Linked Recipient sees cover, title, Opening Date and Unlock Moment, but no Message or Photos', async () => {
    const id = await sealedToSam();
    const res = await sam.get(`/capsules/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Graduation Day', status: 'sealed', unlocked: false, isOwner: false, message: null, photos: [] });
    expect(res.body.coverUrl).toMatch(/^https:\/\/r2\.test\/covers\//); // Cover is visible when locked
    expect(res.body.openingDate).toBeTruthy();
    expect(res.body.unlockAt).toBeTruthy();
  });

  it('the Recipient sees the Recipient name only; the Owner sees name and email (G-7)', async () => {
    const id = await sealedToSam();
    expect((await sam.get(`/capsules/${id}`)).body.recipient).toEqual({ isSelf: false, name: 'Sam', email: null });
    expect((await rina.get(`/capsules/${id}`)).body.recipient).toEqual({ isSelf: false, name: 'Sam', email: 'sam@example.com' });
  });

  it('server time alone decides: the Owner cannot read the Message before the Unlock Moment either; after it, both can', async () => {
    const id = await sealedToSam();
    expect((await rina.get(`/capsules/${id}`)).body).toMatchObject({ message: null, unlocked: false, isOwner: true });
    await moveUnlockAt(id, 'past');
    expect((await rina.get(`/capsules/${id}`)).body).toMatchObject({ message: 'Dear Sam', unlocked: true });
    expect((await sam.get(`/capsules/${id}`)).body).toMatchObject({ message: 'Dear Sam', unlocked: true });
  });

  it('Same answer on every path: a non-member gets the same 404 as for an id that does not exist', async () => {
    const id = await sealedToSam();
    const missing = '00000000-0000-0000-0000-000000000000';
    for (const target of [id, missing]) {
      for (const res of [await eve.get(`/capsules/${target}`), await eve.post(`/capsules/${target}/seal`), await eve.delete(`/capsules/${target}`)]) {
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('CAPSULE_NOT_FOUND');
      }
    }
  });

  it('server time is served for the client\'s countdown offset', async () => {
    const res = await sam.get('/server-time');
    expect(res.status).toBe(200);
    expect(Math.abs(new Date(res.body.now).getTime() - Date.now())).toBeLessThan(5000);
  });
});
