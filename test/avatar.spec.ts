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
let lee: Awaited<ReturnType<typeof signedIn>>;
const userId = async (email: string) => (await query<{ id: string }>('select id from users where email = $1', [email]))[0].id;

beforeAll(async () => ({ app, mail, storage } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  storage.objects.clear();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
  lee = await signedIn(app, mail, 'lee@example.com', 'Lee');
  await rina.upload('/profile/avatar', 'file', PNG, 'me.png');
  await sam.upload('/profile/avatar', 'file', PNG, 'me.png');
});

async function capsuleRinaToSam({ seal }: { seal: boolean }) {
  const date = (await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`))[0].d;
  const { body } = await rina.post('/capsules', { title: 'T', category: 'personal', message: 'Hi', openingDate: date });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
  if (seal) expect((await rina.post(`/capsules/${body.id}/seal`)).status).toBe(200);
}

describe('Avatar storage', () => {
  it('upload stores it privately under avatars/{user_id}/ and the user reads it', async () => {
    const id = await userId('rina@example.com');
    expect(storage.objects.has(`avatars/${id}/avatar.png`)).toBe(true);
    expect((await rina.get('/profile')).body.avatarUrl).toBe(`https://r2.test/avatars/${id}/avatar.png?expires=3600`);
    expect((await rina.get(`/users/${id}/avatar`)).body.url).toMatch(/avatar\.png/);
  });

  it('same type rule as photos', async () => {
    const res = await lee.upload('/profile/avatar', 'file', Buffer.from('GIF89a'), 'a.png');
    expect(res.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
  });

  it('Stranger cannot read avatar', async () => {
    const res = await lee.get(`/users/${await userId('rina@example.com')}/avatar`);
    expect(res.status).toBe(404);
  });

  it('Linked pair can read each other', async () => {
    await capsuleRinaToSam({ seal: true });
    expect((await rina.get(`/users/${await userId('sam@example.com')}/avatar`)).status).toBe(200);
    expect((await sam.get(`/users/${await userId('rina@example.com')}/avatar`)).status).toBe(200);
  });

  it('Draft grants nothing', async () => {
    await capsuleRinaToSam({ seal: false });
    expect((await rina.get(`/users/${await userId('sam@example.com')}/avatar`)).status).toBe(404);
    expect((await sam.get(`/users/${await userId('rina@example.com')}/avatar`)).status).toBe(404);
  });
});
