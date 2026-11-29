import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CreateRemindersJob } from '../src/jobs/application/create-reminders.job.js';
import { buildApp, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';
import { setSealTimes } from './time-travel.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
let app: INestApplication;
let mail: FakeMail;
let rina: Awaited<ReturnType<typeof signedIn>>;
let sam: Awaited<ReturnType<typeof signedIn>>;
const run = () => app.get(CreateRemindersJob).run();

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com');
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
});

async function sealedToSam() {
  const [{ d }] = await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + 30, 'YYYY-MM-DD') as d`);
  const { body } = await rina.post('/capsules', { title: 'T', category: 'personal', message: 'Hi', openingDate: d });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, { recipientName: 'Sam', recipientEmail: 'sam@example.com' });
  await rina.post(`/capsules/${body.id}/seal`);
  return body.id as string;
}
const linkedAgo = (id: string, ago: string) => query(`update capsule_recipients set linked_at = now() + $2::interval where capsule_id = $1`, [id, ago]);
const reminders = () =>
  query<{ who: string; type: string }>(
    `select split_part(u.email, '@', 1) as who, n.type::text from notifications n join users u on u.id = n.user_id
     where n.type in ('reminder_7d', 'reminder_1d') order by who, n.type`,
  );

describe('Reminder job', () => {
  it('Sealed 3 days before opening: only reminder_1d, not reminder_7d', async () => {
    const id = await sealedToSam();
    await setSealTimes(id, '-2 days', '+23 hours');
    await linkedAgo(id, '-2 days');
    await run();
    expect(await reminders()).toEqual([
      { who: 'rina', type: 'reminder_1d' },
      { who: 'sam', type: 'reminder_1d' },
    ]);
  });

  it('a week out: reminder_7d only, once even if rerun', async () => {
    const id = await sealedToSam();
    await setSealTimes(id, '-20 days', '+6 days');
    await linkedAgo(id, '-20 days');
    await run();
    await run();
    expect(await reminders()).toEqual([
      { who: 'rina', type: 'reminder_7d' },
      { who: 'sam', type: 'reminder_7d' },
    ]);
  });

  it('Reminders off: no Reminders, but sealed still came', async () => {
    await sam.patch('/profile', { remindersEnabled: false });
    const id = await sealedToSam();
    await setSealTimes(id, '-20 days', '+6 days');
    await linkedAgo(id, '-20 days');
    await run();
    expect(await reminders()).toEqual([{ who: 'rina', type: 'reminder_7d' }]);
    expect(await query(`select 1 from notifications n join users u on u.id = n.user_id where u.email = 'sam@example.com' and n.type = 'sealed'`)).toHaveLength(1);
  });

  it('skips a Reminder whose time passed before that person gained access', async () => {
    const id = await sealedToSam();
    await setSealTimes(id, '-20 days', '+6 days');
    await linkedAgo(id, '-1 hour'); // Sam linked after the 7-day mark
    await run();
    expect(await reminders()).toEqual([{ who: 'rina', type: 'reminder_7d' }]);
  });

  it('nothing once unlocked, and the run is recorded', async () => {
    const id = await sealedToSam();
    await setSealTimes(id, '-20 days', '-1 hour');
    await run();
    expect(await reminders()).toEqual([]);
    expect(await query(`select 1 from job_runs where job_name = 'create-reminders' and succeeded`)).toHaveLength(1);
  });
});
