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

const firstOpened = async (id: string) =>
  (await query<{ t: Date | null }>('select first_opened_at as t from capsule_recipients where capsule_id = $1', [id]))[0].t;

describe('Unlock and read the Message (#17)', () => {
  it('Unlock job stalled: once the Unlock Moment passes, Owner and Linked Recipient read the Message with no job run', async () => {
    const id = await sealedToSam();
    await moveUnlockAt(id, 'past');
    expect(await query('select 1 from job_runs')).toHaveLength(0);
    for (const who of [rina, sam]) expect((await who.get(`/capsules/${id}`)).body).toMatchObject({ unlocked: true, message: 'Dear Sam' });
    expect((await query<{ status: string }>('select status::text from capsules where id = $1', [id]))[0].status).toBe('sealed'); // never stored as unlocked
  });

  it('Second view: the Recipient\'s first view sets first_opened_at once; a later view keeps it', async () => {
    const id = await sealedToSam();
    await moveUnlockAt(id, 'past');
    expect((await sam.post(`/capsules/${id}/opened`)).status).toBe(204);
    const first = await firstOpened(id);
    expect(first).not.toBeNull();
    await sam.post(`/capsules/${id}/opened`);
    expect(await firstOpened(id)).toEqual(first);
  });

  it('the Owner viewing a Capsule addressed to someone else never sets it; nothing is set before the Unlock Moment (G-3)', async () => {
    const id = await sealedToSam();
    await sam.post(`/capsules/${id}/opened`);
    expect(await firstOpened(id)).toBeNull();
    await moveUnlockAt(id, 'past');
    await rina.post(`/capsules/${id}/opened`);
    expect(await firstOpened(id)).toBeNull();
    expect((await eve.post(`/capsules/${id}/opened`)).status).toBe(404);
  });
});

describe('Invite Message panel (#19)', () => {
  it('Capsule Details carries the Owner name for the invite text', async () => {
    const id = await sealedToSam();
    expect((await rina.get(`/capsules/${id}`)).body.ownerName).toBe('Rina Das');
    expect((await sam.get(`/capsules/${id}`)).body.ownerName).toBe('Rina Das');
  });
});

describe('Photo gallery after unlock (#21)', () => {
  async function withPhoto() {
    const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
    const { body } = await rina.post('/capsules', { title: 'Trip', category: 'personal', message: 'Hi', openingDate: d });
    await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
    const photo = (await rina.uploadPost(`/capsules/${body.id}/photos`, 'file', PNG, 'p.png')).body;
    await rina.patch(`/capsules/${body.id}/photos/${photo.id}`, { caption: 'Sunrise at the top', description: 'Cold and worth it' });
    await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    expect((await rina.post(`/capsules/${body.id}/seal`)).status).toBe(200);
    return body.id as string;
  }

  it('Sealed photo: before the Unlock Moment no member gets a Photo or a link, the Owner included', async () => {
    const id = await withPhoto();
    for (const who of [rina, sam]) expect((await who.get(`/capsules/${id}`)).body.photos).toEqual([]);
  });

  it('Captions kept: after unlock both members get every Photo with caption, description and a 1-hour URL in one response', async () => {
    const id = await withPhoto();
    await moveUnlockAt(id, 'past');
    for (const who of [rina, sam]) {
      const [p] = (await who.get(`/capsules/${id}`)).body.photos;
      expect(p).toMatchObject({ caption: 'Sunrise at the top', description: 'Cold and worth it' });
      expect(p.url).toMatch(/^https:\/\/r2\.test\/.*expires=3600$/);
    }
  });
});
