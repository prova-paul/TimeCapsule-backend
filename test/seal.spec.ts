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

beforeAll(async () => ({ app, mail } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  rina = await signedIn(app, mail, 'rina@example.com'); // Home Time Zone Asia/Dhaka
  sam = await signedIn(app, mail, 'sam@example.com', 'Sam');
});

/** A date N days from today in Dhaka, as YYYY-MM-DD. */
const dhakaDate = async (days: number) =>
  (await query<{ d: string }>(`select to_char((now() at time zone 'Asia/Dhaka')::date + $1::int, 'YYYY-MM-DD') as d`, [days]))[0].d;

async function completeDraft(recipient: object = { recipientName: 'Sam', recipientEmail: 'sam@example.com' }, openingDate?: string) {
  const { body } = await rina.post('/capsules', { title: 'For Sam', category: 'personal', message: 'Hi', openingDate: openingDate ?? (await dhakaDate(30)) });
  await rina.upload(`/capsules/${body.id}/cover`, 'file', PNG, 'c.png');
  await rina.post(`/capsules/${body.id}/recipient`, recipient);
  return body.id as string;
}
const seal = (id: string, who = rina) => who.post(`/capsules/${id}/seal`);
const row = async (id: string) => (await query<Record<string, unknown>>('select * from capsules where id = $1', [id]))[0];

describe('seal validates and seals atomically', () => {
  it('a complete Draft seals; Photos are optional', async () => {
    const id = await completeDraft();
    const res = await seal(id);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('sealed');
    expect(res.body.unlockAt).toBeTruthy();
    const r = await row(id);
    expect(r).toMatchObject({ status: 'sealed', capsule_time_zone: 'Asia/Dhaka' });
    expect(r.sealed_at).not.toBeNull();
  });

  it('Missing fields: MISSING_FIELDS lists them and the Capsule stays a Draft', async () => {
    const { body } = await rina.post('/capsules', { title: 'Empty' });
    const res = await seal(body.id);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'MISSING_FIELDS', details: { fields: ['category', 'cover', 'message', 'openingDate', 'recipient'] } });
    expect((await row(body.id)).status).toBe('draft');
  });

  it('RPC error with extra data: no cover and no message gives ["cover","message"]', async () => {
    const { body } = await rina.post('/capsules', { title: 'T', category: 'personal', openingDate: await dhakaDate(5) });
    await rina.post(`/capsules/${body.id}/recipient`, { isSelf: true });
    expect((await seal(body.id)).body.error.details).toEqual({ fields: ['cover', 'message'] });
  });

  it('Other without a label: MISSING_FIELDS', async () => {
    const id = await completeDraft();
    await rina.patch(`/capsules/${id}`, { category: 'other' });
    expect((await seal(id)).body.error.details.fields).toEqual(['customLabel']);
  });

  it('Seal without a Recipient: MISSING_FIELDS with recipient', async () => {
    const id = await completeDraft();
    await rina.delete(`/capsules/${id}/recipient`);
    expect((await seal(id)).body.error.details.fields).toEqual(['recipient']);
  });

  it('Not the owner: CAPSULE_NOT_FOUND; Already sealed: NOT_DRAFT', async () => {
    const id = await completeDraft();
    expect((await seal(id, sam)).body.error.code).toBe('CAPSULE_NOT_FOUND');
    await seal(id);
    expect((await seal(id)).body.error.code).toBe('NOT_DRAFT');
  });
});

/** The Dhaka date and HH:MM that is [minutes] from now (crosses midnight correctly). */
const dhakaMoment = async (minutes: number) =>
  (await query<{ date: string; time: string }>(
    `select to_char(now() at time zone 'Asia/Dhaka' + make_interval(mins => $1::int), 'YYYY-MM-DD') as date,
            to_char(now() at time zone 'Asia/Dhaka' + make_interval(mins => $1::int), 'HH24:MI') as time`,
    [minutes],
  ))[0];

describe('Opening Date and Time range: any future moment up to 10 years', () => {
  for (const [name, days] of [['Today with no time (midnight has passed)', 0], ['Stale draft date', -30], ['More than 10 years', 3654]] as const) {
    it(`${name}: INVALID_OPENING_DATE`, async () => {
      const id = await completeDraft(undefined, await dhakaDate(days));
      const res = await seal(id);
      expect(res.body.error).toMatchObject({ code: 'INVALID_OPENING_DATE', details: { fields: ['openingDate'] } });
      expect((await row(id)).status).toBe('draft');
    });
  }

  it('a time earlier today (already passed): INVALID_OPENING_DATE', async () => {
    const past = await dhakaMoment(-10);
    const id = await completeDraft(undefined, past.date);
    await rina.patch(`/capsules/${id}`, { openingTime: past.time });
    expect((await seal(id)).body.error.code).toBe('INVALID_OPENING_DATE');
  });

  it('a few minutes from now is allowed', async () => {
    const soon = await dhakaMoment(10);
    const id = await completeDraft(undefined, soon.date);
    await rina.patch(`/capsules/${id}`, { openingTime: soon.time });
    expect((await seal(id)).status).toBe(200);
  });

  it('tomorrow in the Home Time Zone is allowed', async () => {
    expect((await seal(await completeDraft(undefined, await dhakaDate(1)))).status).toBe(200);
  });
});

describe('Opening Time on a Draft', () => {
  it('is saved as HH:MM, can be cleared, and must be a real time', async () => {
    const id = await completeDraft();
    expect((await rina.patch(`/capsules/${id}`, { openingTime: '09:37' })).body.openingTime).toBe('09:37');
    expect((await rina.patch(`/capsules/${id}`, { openingTime: '25:00' })).body.error.code).toBe('VALIDATION');
    expect((await rina.patch(`/capsules/${id}`, { openingTime: null })).body.openingTime).toBeNull();
  });
});

describe('Unlock Moment computed and frozen at sealing', () => {
  it('Dhaka midnight: 1 March 2027 unlocks at 2027-02-28 18:00 UTC', async () => {
    const id = await completeDraft();
    // "Now" can't move, so check the stored formula on this row and the Dhaka example separately.
    await query(`update capsules set opening_date = (now() at time zone 'Asia/Dhaka')::date + 30 where id = $1`, [id]);
    await seal(id);
    const [{ ok }] = await query<{ ok: boolean }>(
      `select unlock_at = opening_date::timestamp at time zone 'Asia/Dhaka' as ok from capsules where id = $1`,
      [id],
    );
    expect(ok).toBe(true);
    const [{ utc }] = await query<{ utc: string }>(`select to_char(('2027-03-01'::date)::timestamp at time zone 'Asia/Dhaka' at time zone 'UTC', 'YYYY-MM-DD HH24:MI') as utc`);
    expect(utc).toBe('2027-02-28 18:00');
  });

  it('with an Opening Time: 1 March 2027 09:37 in Dhaka unlocks at 03:37 UTC', async () => {
    const id = await completeDraft();
    await rina.patch(`/capsules/${id}`, { openingTime: '09:37' });
    await seal(id);
    const [{ ok }] = await query<{ ok: boolean }>(
      `select unlock_at = (opening_date + opening_time)::timestamp at time zone 'Asia/Dhaka' as ok from capsules where id = $1`,
      [id],
    );
    expect(ok).toBe(true);
    const [{ utc }] = await query<{ utc: string }>(`select to_char(('2027-03-01'::date + '09:37'::time)::timestamp at time zone 'Asia/Dhaka' at time zone 'UTC', 'YYYY-MM-DD HH24:MI') as utc`);
    expect(utc).toBe('2027-03-01 03:37');
  });

  it('a later Home Time Zone change does not move it', async () => {
    const id = await completeDraft();
    await seal(id);
    const before = (await row(id)).unlock_at;
    await rina.patch('/profile', { homeTimeZone: 'Europe/London' });
    expect((await row(id)).unlock_at).toEqual(before);
  });
});

describe('Sealed Capsules are immutable', () => {
  it('Edit after sealing: API and database both refuse', async () => {
    const id = await completeDraft();
    await seal(id);
    expect((await rina.patch(`/capsules/${id}`, { title: 'New' })).body.error.code).toBe('NOT_DRAFT');
    await expect(query(`update capsules set title = 'x' where id = $1`, [id])).rejects.toThrow('NOT_DRAFT');
    await expect(query(`update messages set body = 'x' where capsule_id = $1`, [id])).rejects.toThrow('NOT_DRAFT');
  });

  it('Recipient email frozen, but linking still works', async () => {
    const id = await completeDraft({ recipientName: 'Lee', recipientEmail: 'lee@example.com' });
    await seal(id);
    await expect(query(`update capsule_recipients set recipient_email = 'x@example.com' where capsule_id = $1`, [id])).rejects.toThrow('NOT_DRAFT');
    await query(
      `update capsule_recipients set recipient_user_id = (select id from users where email = 'sam@example.com'), linked_at = now() where capsule_id = $1`,
      [id],
    );
  });

  it('Stored status is only draft or sealed; no unlocked_at column', async () => {
    const [{ labels }] = await query<{ labels: string[] }>(`select enum_range(null::capsule_status)::text[] as labels`);
    expect(labels).toEqual(['draft', 'sealed']);
    expect(await query(`select 1 from information_schema.columns where table_name = 'capsules' and column_name = 'unlocked_at'`)).toHaveLength(0);
  });
});

describe('Linking at sealing', () => {
  it('links an already verified Recipient', async () => {
    const id = await completeDraft();
    await seal(id);
    const [r] = await query<{ ok: boolean }>(
      `select recipient_user_id = (select id from users where email = 'sam@example.com') and linked_at is not null as ok from capsule_recipients where capsule_id = $1`,
      [id],
    );
    expect(r.ok).toBe(true);
  });

  it('Self-addressed links the Owner; an unknown email stays pending', async () => {
    const self = await completeDraft({ isSelf: true });
    await seal(self);
    const [s] = await query<{ ok: boolean }>(`select recipient_user_id = (select id from users where email = 'rina@example.com') as ok from capsule_recipients where capsule_id = $1`, [self]);
    expect(s.ok).toBe(true);

    const pending = await completeDraft({ recipientName: 'Lee', recipientEmail: 'lee@example.com' });
    await seal(pending);
    const [p] = await query<{ recipient_user_id: string | null }>(`select recipient_user_id from capsule_recipients where capsule_id = $1`, [pending]);
    expect(p.recipient_user_id).toBeNull();
  });

  it('a Linked Recipient cannot be deleted', async () => {
    await seal(await completeDraft());
    await expect(query(`delete from users where email = 'sam@example.com'`)).rejects.toThrow(/foreign key/);
  });
});

describe('Test-only unlock_at fixture', () => {
  it('moves a Sealed Capsule past its Unlock Moment despite the triggers', async () => {
    const id = await completeDraft();
    await seal(id);
    await moveUnlockAt(id, 'past');
    const [{ past }] = await query<{ past: boolean }>('select unlock_at < now() as past from capsules where id = $1', [id]);
    expect(past).toBe(true);
  });
});
