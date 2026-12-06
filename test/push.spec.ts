import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SendPushesJob } from '../src/jobs/application/send-pushes.job.js';
import { buildApp, FakeMail, FakePush, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let push: FakePush;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;
const run = () => app.get(SendPushesJob).run();

beforeAll(async () => ({ app, mail, push } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  push.sent = [];
  push.dead = [];
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
});

async function sealedToSam(title = 'For Sam') {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title, category: 'personal', message: 'Secret words', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
  await rina.post(`/capsules/${body.id}/seal`);
  return body.id as string;
}

describe('Phone push (ADR-0019)', () => {
  it('a phone registers its token; a sealed Notification is pushed to it once, title only', async () => {
    expect((await sam.post('/notifications/devices', { token: 'sam-phone' })).status).toBe(204);
    const id = await sealedToSam();

    await run();
    await run();

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0].tokens).toEqual(['sam-phone']);
    expect(push.sent[0].title).toBe('A capsule was sealed for you');
    expect(push.sent[0].body).toContain('"For Sam" opens on');
    expect(push.sent[0].data).toEqual({ capsuleId: id, type: 'sealed' });
    expect(JSON.stringify(push.sent)).not.toContain('Secret words');
  });

  it('reminders are pushed; unlocked is not (the phone already alerts at the Unlock Moment, ADR-0018)', async () => {
    await sam.post('/notifications/devices', { token: 'sam-phone' });
    const id = await sealedToSam();
    await run();
    push.sent = [];
    const [{ sam_id }] = await query<{ sam_id: string }>(`select id as sam_id from users where email = 'sam@example.com'`);
    await query(`insert into notifications (user_id, capsule_id, type) values ($1, $2, 'reminder_1d'), ($1, $2, 'unlocked')`, [sam_id, id]);

    await run();

    expect(push.sent.map((p) => p.data.type)).toEqual(['reminder_1d']);
    expect(push.sent[0].title).toBe('Opens tomorrow');
  });

  it('a token moves to whoever signed in last on that phone; removing it stops pushes', async () => {
    await rina.post('/notifications/devices', { token: 'shared-phone' });
    await sam.post('/notifications/devices', { token: 'shared-phone' });
    expect(await query(`select u.email from device_tokens d join users u on u.id = d.user_id`)).toEqual([{ email: 'sam@example.com' }]);

    expect((await sam.delete('/notifications/devices/shared-phone')).status).toBe(204);
    await sealedToSam();
    await run();
    expect(push.sent).toEqual([]);
  });

  it('tokens Firebase calls dead are forgotten', async () => {
    await sam.post('/notifications/devices', { token: 'old-phone' });
    await sam.post('/notifications/devices', { token: 'new-phone' });
    push.dead = ['old-phone'];
    await sealedToSam();

    await run();

    expect(await query(`select token from device_tokens`)).toEqual([{ token: 'new-phone' }]);
  });

  it('an empty token is refused', async () => {
    expect((await sam.post('/notifications/devices', { token: '' })).status).toBe(400);
  });
});
