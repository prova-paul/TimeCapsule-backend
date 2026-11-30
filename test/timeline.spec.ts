import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import request from 'supertest';
import { truncateAll } from './db.js';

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

