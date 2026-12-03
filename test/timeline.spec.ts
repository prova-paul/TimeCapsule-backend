import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import request from 'supertest';
import { query, truncateAll } from './db.js';
import { setSealTimes } from './time-travel.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
});

const draft = async (body: object) => (await rina.post('/capsules', body)).body.id as string;
const titles = (res: { body: { items: { title: string | null }[] } }) => res.body.items.map((i) => i.title);

describe('Timeline contents', () => {
  it('lists the Owner\'s Drafts as created Drafts; another Owner\'s Draft addressed to me is hidden', async () => {
    await draft({ title: 'Mine' });
    const theirs = (await sam.post('/capsules', { title: 'For Rina' })).body.id;
    await sam.post(`/capsules/${theirs}/recipient`, { recipientName: 'Rina', recipientEmail: 'rina@example.com' });

    const res = await rina.get('/timeline');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ title: 'Mine', role: 'created', displayStatus: 'draft' });
  });

  it('a card carries cover, title, Category or Custom Label and Opening Date', async () => {
    await draft({ title: 'Grad', category: 'other', customLabel: 'Graduation', openingDate: '2031-06-20' });
    const [item] = (await rina.get('/timeline')).body.items;
    expect(item).toMatchObject({ title: 'Grad', category: 'other', customLabel: 'Graduation', openingDate: '2031-06-20', coverUrl: null });
    expect(item).not.toHaveProperty('message');
  });

  it('needs a login', async () => {
    expect((await request(app.getHttpServer()).get('/timeline')).status).toBe(401);
  });
});

describe('Filter, sort and paginate', () => {
  it('Undated drafts last: Opening soonest is date ascending, undated after, then newest first', async () => {
    await draft({ title: 'undated old' });
    await draft({ title: 'late', openingDate: '2032-01-01' });
    await draft({ title: 'soon', openingDate: '2030-01-01' });
    await draft({ title: 'undated new' });
    expect(titles(await rina.get('/timeline'))).toEqual(['soon', 'late', 'undated new', 'undated old']);
  });

  it('Recently created is newest first', async () => {
    for (const t of ['a', 'b', 'c']) await draft({ title: t, openingDate: '2030-01-01' });
    expect(titles(await rina.get('/timeline?sort=recent'))).toEqual(['c', 'b', 'a']);
  });

  it('filters by Category (Custom Labels under Other), status and role', async () => {
    await draft({ title: 'p', category: 'personal' });
    await draft({ title: 'o', category: 'other', customLabel: 'Travel' });
    expect(titles(await rina.get('/timeline?category=other'))).toEqual(['o']);
    expect(titles(await rina.get('/timeline?status=draft&role=created')).sort()).toEqual(['o', 'p']);
    expect(titles(await rina.get('/timeline?role=received'))).toEqual([]);
    expect((await rina.get('/timeline?category=nope')).status).toBe(400);
  });

  it('pages 20 at a time with a cursor', async () => {
    for (let i = 0; i < 25; i++) await draft({ title: `t${i}` });
    const first = await rina.get('/timeline?sort=recent');
    expect(first.body.items).toHaveLength(20);
    const second = await rina.get(`/timeline?sort=recent&cursor=${first.body.nextCursor}`);
    expect(second.body.items).toHaveLength(5);
    expect(second.body.nextCursor).toBeNull();
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(25);
  });
});


/** Rina seals a Capsule to Sam (or herself), then the fixture places its Unlock Moment. */
async function sealed(title: string, unlockIn: string, recipient: object = { recipientName: 'Sam', recipientEmail: 'sam@example.com' }) {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 60, 'YYYY-MM-DD') as d`);
  const id = await draft({ title, category: 'personal', message: 'Hi', openingDate: d });
  await rina.upload(`/capsules/${id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${id}/recipient`, recipient);
  expect((await rina.post(`/capsules/${id}/seal`)).status).toBe(200);
  await setSealTimes(id, '-1 day', unlockIn);
  return id;
}

describe('Sealed states on the Timeline (#15)', () => {
  it('a received non-draft Capsule appears for the Linked Recipient with role received', async () => {
    await sealed('For Sam', '+60 days');
    const [item] = (await sam.get('/timeline')).body.items;
    expect(item).toMatchObject({ title: 'For Sam', role: 'received', displayStatus: 'sealed' });
    expect((await rina.get('/timeline')).body.items[0]).toMatchObject({ role: 'created' });
  });

  it('Opens in 10 days: Upcoming; over 30 days: Sealed; past the Unlock Moment: Unlocked', async () => {
    await sealed('ten days', '+10 days');
    await sealed('two months', '+60 days');
    await sealed('opened', '-1 minute');
    const byTitle = Object.fromEntries((await rina.get('/timeline')).body.items.map((i: { title: string; displayStatus: string }) => [i.title, i.displayStatus]));
    expect(byTitle).toEqual({ 'ten days': 'upcoming', 'two months': 'sealed', opened: 'unlocked' });
  });

  it('readyToOpen: unlocked for me as the Recipient and not opened yet; false once opened and for the Owner', async () => {
    const id = await sealed('opened', '-1 minute');
    await sealed('later', '+60 days');
    const ready = async (who: typeof sam) => Object.fromEntries((await who.get('/timeline')).body.items.map((i: { title: string; readyToOpen: boolean }) => [i.title, i.readyToOpen]));
    expect(await ready(sam)).toEqual({ opened: true, later: false });
    expect(await ready(rina)).toEqual({ opened: false, later: false }); // the Owner never opens it as a Recipient
    await sam.post(`/capsules/${id}/opened`);
    expect(await ready(sam)).toEqual({ opened: false, later: false });
  });

  it('a sealed card says when it was sealed; a Draft has no sealedAt', async () => {
    await sealed('kept', '+60 days');
    await draft({ title: 'still a draft' });
    const byTitle = Object.fromEntries((await rina.get('/timeline')).body.items.map((i: { title: string; sealedAt: string | null }) => [i.title, i.sealedAt]));
    expect(byTitle['still a draft']).toBeNull();
    expect(new Date(byTitle.kept!).getTime()).toBeLessThan(Date.now()); // set a day back by setSealTimes
  });

  it('the status filter covers all four statuses', async () => {
    await draft({ title: 'd' });
    await sealed('u', '+10 days');
    await sealed('s', '+60 days');
    await sealed('o', '-1 minute');
    for (const [status, title] of [['draft', 'd'], ['upcoming', 'u'], ['sealed', 's'], ['unlocked', 'o']]) {
      expect(titles(await rina.get(`/timeline?status=${status}`))).toEqual([title]);
    }
  });
});

describe('Timeline for the mobile design: counts and sender', () => {
  it('counts per status for the chosen Category and role, whatever the status filter', async () => {
    await draft({ title: 'd', category: 'celebration' });
    await sealed('u', '+10 days');
    await sealed('o', '-1 minute');
    const all = (await rina.get('/timeline?status=draft')).body;
    expect(all.counts).toEqual({ draft: 1, sealed: 0, upcoming: 1, unlocked: 1 });
    expect((await rina.get('/timeline?category=celebration')).body.counts).toEqual({ draft: 1, sealed: 0, upcoming: 0, unlocked: 0 });
  });

  it('a received Capsule names its Owner as the sender; my own do not', async () => {
    await sealed('For Sam', '+60 days');
    expect((await sam.get('/timeline')).body.items[0].senderName).toBe('Rina Das');
    expect((await rina.get('/timeline')).body.items[0].senderName).toBeNull();
  });
});
