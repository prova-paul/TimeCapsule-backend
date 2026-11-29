import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NotifyUnlockedCapsulesJob } from '../src/jobs/application/notify-unlocked-capsules.job.js';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';
import { moveUnlockAt } from './time-travel.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;
const run = () => app.get(NotifyUnlockedCapsulesJob).run();

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com');
  await signedIn(app, mail, 'sam@example.com', 'Sam');
});

async function sealedTo(recipient: object) {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title: 'T', category: 'personal', message: 'Hi', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, recipient);
  await rina.post(`/capsules/${body.id}/seal`);
  return body.id as string;
}
const unlocked = () =>
  query<{ email: string; n: number }>(
    `select u.email, count(*)::int as n from notifications n join users u on u.id = n.user_id where n.type = 'unlocked' group by u.email order by u.email`,
  );

describe('Unlock notification job', () => {
  it('Job rerun: each person has one unlocked Notification for the Capsule', async () => {
    const id = await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    await moveUnlockAt(id, 'past');
    await run();
    await run();
    expect(await unlocked()).toEqual([
      { email: 'rina@example.com', n: 1 },
      { email: 'sam@example.com', n: 1 },
    ]);
  });

  it('one row when Self-addressed', async () => {
    await moveUnlockAt(await sealedTo({ isSelf: true }), 'past');
    await run();
    expect(await unlocked()).toEqual([{ email: 'rina@example.com', n: 1 }]);
  });

  it('nothing before the Unlock Moment, and a Pending Recipient gets nothing yet', async () => {
    await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    const pending = await sealedTo({ recipientName: 'Lee', recipientEmail: 'lee@example.com' });
    await run();
    expect(await unlocked()).toEqual([]);
    await moveUnlockAt(pending, 'past');
    await run();
    expect(await unlocked()).toEqual([{ email: 'rina@example.com', n: 1 }]);
  });

  it('never writes to capsules, and records its run', async () => {
    const id = await sealedTo({ recipientName: 'Sam', recipientEmail: 'sam@example.com' });
    await moveUnlockAt(id, 'past');
    const [before] = await query<{ updated_at: Date }>('select updated_at from capsules where id = $1', [id]);
    await run();
    const [after] = await query<{ updated_at: Date }>('select updated_at from capsules where id = $1', [id]);
    expect(after.updated_at).toEqual(before.updated_at);
    expect(await query(`select 1 from job_runs where job_name = 'notify-unlocked-capsules' and succeeded`)).toHaveLength(1);
  });
});
