import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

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

const draft = (body: object = { title: 'For future me', category: 'personal', message: 'Hello' }) => rina.post('/capsules', body);

describe('Drafts are private and freely editable', () => {
  it('creates a Draft with title, Category and Message; the Owner reads it back', async () => {
    const res = await draft();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'draft', title: 'For future me', category: 'personal', customLabel: null, message: 'Hello' });
    expect((await rina.get(`/capsules/${res.body.id}`)).body).toMatchObject({ title: 'For future me', message: 'Hello' });
  });

  it('a Draft may be empty and is edited freely', async () => {
    const { body } = await draft({});
    const res = await rina.patch(`/capsules/${body.id}`, { title: 'Later', message: 'Dear me' });
    expect(res.body).toMatchObject({ title: 'Later', message: 'Dear me', category: null });
  });

  it('Recipient cannot see a Draft: anyone else gets 404 CAPSULE_NOT_FOUND on every path', async () => {
    const { body } = await draft();
    for (const res of [await sam.get(`/capsules/${body.id}`), await sam.patch(`/capsules/${body.id}`, { title: 'x' }), await sam.delete(`/capsules/${body.id}`)]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('CAPSULE_NOT_FOUND');
    }
    expect((await sam.get('/capsules/00000000-0000-0000-0000-000000000000')).body.error.code).toBe('CAPSULE_NOT_FOUND');
  });
});

describe('Owner, author and writable columns', () => {
  it('Owner and author are the caller', async () => {
    const { body } = await draft();
    const [row] = await query<{ owner: string; author: string; me: string }>(
      `select c.owner_id as owner, m.author_id as author, u.id as me from capsules c join messages m on m.capsule_id = c.id join users u on u.email = 'rina@example.com' where c.id = $1`,
      [body.id],
    );
    expect(row.owner).toBe(row.me);
    expect(row.author).toBe(row.me);
  });

  it('Ownership transfer and direct seal attempts are refused', async () => {
    const { body } = await draft();
    for (const field of [{ ownerId: '00000000-0000-0000-0000-000000000000' }, { status: 'sealed' }, { unlockAt: '2030-01-01T00:00:00Z' }, { sealedAt: '2030-01-01T00:00:00Z' }]) {
      expect((await rina.patch(`/capsules/${body.id}`, field)).status).toBe(400);
    }
    const [row] = await query<{ status: string }>('select status from capsules where id = $1', [body.id]);
    expect(row.status).toBe('draft');
  });
});

describe('Category, Custom Label and text limits', () => {
  it('only the four Categories', async () => {
    expect((await draft({ category: 'work' })).body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['category'] } });
  });

  it('a Custom Label only with Other, at most 30', async () => {
    const { body } = await draft({ category: 'other', customLabel: 'Graduation' });
    expect(body.customLabel).toBe('Graduation');
    const wrong = await rina.patch(`/capsules/${body.id}`, { category: 'personal' });
    expect(wrong.body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['customLabel'] } });
    expect((await draft({ category: 'other', customLabel: 'x'.repeat(31) })).body.error.details.fields).toEqual(['customLabel']);
  });

  it('Server limit lands on the right field', async () => {
    expect((await draft({ title: 'x'.repeat(81) })).body.error.details.fields).toEqual(['title']);
    expect((await draft({ message: 'x'.repeat(10_001) })).body.error.details.fields).toEqual(['message']);
  });

  it('Constraint names follow the convention', async () => {
    const rows = await query<{ conname: string }>(`select conname from pg_constraint where contype = 'c' and connamespace = 'public'::regnamespace`);
    expect(rows.length).toBeGreaterThan(0);
    for (const { conname } of rows) expect(conname).toMatch(/^ck_[a-z_]+__[a-z_]+__[a-z_]+$/);
  });
});

describe('Deleting Drafts and RESTRICT', () => {
  it('Owner deletes a Draft: its rows are gone', async () => {
    const { body } = await draft();
    expect((await rina.delete(`/capsules/${body.id}`)).status).toBe(204);
    expect(await query('select 1 from capsules where id = $1', [body.id])).toHaveLength(0);
    expect(await query('select 1 from messages where capsule_id = $1', [body.id])).toHaveLength(0);
  });

  it('a user who owns a Capsule cannot be deleted', async () => {
    await draft();
    await expect(query(`delete from users where email = 'rina@example.com'`)).rejects.toThrow(/foreign key/);
  });
});
