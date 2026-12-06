import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';
import { moveUnlockAt } from './time-travel.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com');
});

async function sealedTo(recipient: object, title = 'For you') {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title, category: 'personal', message: 'Hi', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, recipient);
  expect((await rina.post(`/capsules/${body.id}/seal`)).status).toBe(200);
  return body.id as string;
}
const notes = (email: string) =>
  query<{ type: string; read_at: Date | null }>(`select n.type::text, n.read_at from notifications n join users u on u.id = n.user_id where u.email = $1 order by n.created_at`, [email]);

describe('Notification types and triggers', () => {
  it('sealed goes to an already Linked Recipient at sealing', async () => {
    await signedIn(app, mail, 'sam@example.com', 'Sam');
    await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    expect(await notes('sam@example.com')).toEqual([{ type: 'sealed', read_at: null }]);
  });

  it('Self-addressed seal: no sealed Notification', async () => {
    await sealedTo({ isSelf: true });
    expect(await notes('rina@example.com')).toEqual([]);
  });
});

describe('Exact-email linking and catch-up', () => {
  it('Different email: sam+x is not linked and sees nothing', async () => {
    const id = await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    await signedIn(app, mail, 'sam+x@example.com', 'Sam');
    expect(await notes('sam+x@example.com')).toEqual([]);
    const [r] = await query<{ recipient_user_id: string | null }>('select recipient_user_id from capsule_recipients where capsule_id = $1', [id]);
    expect(r.recipient_user_id).toBeNull();
  });

  it('a Pending Recipient who verifies before unlock is linked with one sealed catch-up', async () => {
    const id = await sealedTo({ recipientName: 'Lee', recipientEmail: 'lee@example.com' });
    await signedIn(app, mail, 'lee@example.com', 'Lee');
    expect(await notes('lee@example.com')).toEqual([{ type: 'sealed', read_at: null }]);
    const [r] = await query<{ ok: boolean }>(
      `select recipient_user_id = (select id from users where email = 'lee@example.com') and linked_at is not null as ok from capsule_recipients where capsule_id = $1`,
      [id],
    );
    expect(r.ok).toBe(true);
  });

  it('Pending Recipient signs up after unlock: exactly one unread unlocked Notification, no Reminders', async () => {
    const id = await sealedTo({ recipientName: 'Lee', recipientEmail: 'lee@example.com' });
    await moveUnlockAt(id, 'past');
    await signedIn(app, mail, 'lee@example.com', 'Lee');
    expect(await notes('lee@example.com')).toEqual([{ type: 'unlocked', read_at: null }]);
  });

  it('a Draft addressed to them links nothing', async () => {
    await rina.post('/capsules', { title: 'Draft' }).then(({ body }) => rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Lee', recipientEmail: 'lee@example.com' }));
    await signedIn(app, mail, 'lee@example.com', 'Lee');
    expect(await notes('lee@example.com')).toEqual([]);
  });
});

describe('Bell, list and read state; no content', () => {
  it('List item: type, title and Opening Date only; the table holds no content', async () => {
    const sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
    const id = await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' }, 'Graduation');
    const { body } = await sam.get('/notifications');
    expect(body.items).toHaveLength(1);
    expect(Object.keys(body.items[0]).sort()).toEqual(['capsuleId', 'createdAt', 'id', 'openingDate', 'read', 'title', 'type']);
    expect(body.items[0]).toMatchObject({ type: 'sealed', title: 'Graduation', capsuleId: id, read: false });
    const cols = await query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'notifications'`);
    expect(cols.map((c) => c.column_name).sort()).toEqual(['capsule_id', 'created_at', 'id', 'pushed_at', 'read_at', 'type', 'user_id']);
  });

  it('Tap unread item: marked read and the count drops; others cannot mark it', async () => {
    const sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
    await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    expect((await sam.get('/notifications/unread-count')).body).toEqual({ count: 1 });
    const note = (await sam.get('/notifications')).body.items[0];
    expect((await rina.post(`/notifications/${note.id}/read`)).status).toBe(404);
    expect((await sam.post(`/notifications/${note.id}/read`)).status).toBe(204);
    expect((await sam.get('/notifications/unread-count')).body).toEqual({ count: 0 });
    expect((await sam.get('/notifications')).body.items[0].read).toBe(true);
  });

  it('pages of 20, newest first', async () => {
    const sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
    const id = await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    for (let g = 1; g <= 24; g++) {
      const [{ cid }] = await query<{ cid: string }>(`insert into capsules (owner_id) select owner_id from capsules where id = $1 returning id as cid`, [id]);
      await query(
        `insert into notifications (user_id, capsule_id, type, created_at) select id, $1, 'sealed', now() - ($2 || ' minutes')::interval from users where email = 'sam@example.com'`,
        [cid, g],
      );
    }
    const first = (await sam.get('/notifications')).body;
    expect(first.items).toHaveLength(20);
    const times = first.items.map((i: { createdAt: string }) => i.createdAt);
    expect([...times].sort().reverse()).toEqual(times);
    const second = (await sam.get(`/notifications?cursor=${encodeURIComponent(first.nextCursor)}`)).body;
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
  });
});
