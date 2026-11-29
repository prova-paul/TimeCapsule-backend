import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;
let id: string;

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com', 'Rina Das');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
  id = (await rina.post('/capsules', { title: 'For Sam', message: 'Hi' })).body.id;
});

const rows = () => query<{ recipient_name: string; recipient_email: string; is_self: boolean; recipient_user_id: string | null }>('select * from capsule_recipients where capsule_id = $1', [id]);
const put = (body: object) => rina.post(`/capsules/${id}/recipient`, body);

describe('Recipient is optional until sealing', () => {
  it('Save a Draft with no Recipient: no row', async () => {
    expect((await rina.get(`/capsules/${id}`)).body.recipient).toBeNull();
    expect(await rows()).toHaveLength(0);
  });

  it('Add the Recipient later; email stored trimmed and lower-case', async () => {
    const res = await put({ recipientName: 'Sam', recipientEmail: '  Sam@Example.COM ' });
    expect(res.status).toBe(200);
    expect(res.body.recipient).toEqual({ isSelf: false, name: 'Sam', email: 'sam@example.com' });
    expect(await rows()).toMatchObject([{ recipient_name: 'Sam', recipient_email: 'sam@example.com', is_self: false }]);
  });

  it('Switch Someone else to Myself, then clear', async () => {
    await put({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    const self = await put({ isSelf: true });
    expect(self.body.recipient).toEqual({ isSelf: true, name: 'Rina Das', email: 'rina@example.com' });
    expect(await rows()).toHaveLength(1);
    expect((await rina.delete(`/capsules/${id}/recipient`)).status).toBe(204);
    expect(await rows()).toHaveLength(0);
  });

  it('Half-filled Recipient is refused on the email field', async () => {
    const res = await put({ recipientName: 'Sam' });
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['recipientEmail'] } });
    expect(await rows()).toHaveLength(0);
  });
});

describe('Recipient is Myself or Someone else', () => {
  it('Own email under Someone else returns RECIPIENT_IS_OWNER', async () => {
    const res = await put({ recipientName: 'Me', recipientEmail: ' Rina@Example.com ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('RECIPIENT_IS_OWNER');
  });

  it('the API accepts only recipientName, recipientEmail, isSelf', async () => {
    expect((await put({ recipientName: 'Sam', recipientEmail: 'sam@example.com', recipientUserId: id })).status).toBe(400);
    expect((await put({ recipientName: 'Sam', recipientEmail: 'sam@example.com', linkedAt: '2030-01-01' })).status).toBe(400);
  });

  it('only the Owner of a Draft can add, change or remove its Recipient', async () => {
    expect((await sam.post(`/capsules/${id}/recipient`, { isSelf: true })).body.error.code).toBe('CAPSULE_NOT_FOUND');
    await put({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    expect((await sam.delete(`/capsules/${id}/recipient`)).body.error.code).toBe('CAPSULE_NOT_FOUND');
    expect(await rows()).toHaveLength(1);
  });

  it('Addressed Draft is not shared: no linking, the other account sees nothing', async () => {
    await put({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    expect((await sam.get(`/capsules/${id}`)).status).toBe(404);
    expect((await rows())[0].recipient_user_id).toBeNull();
  });
});
