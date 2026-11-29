import type { INestApplication } from '@nestjs/common';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, FakeGenerator, FakeMail, signedIn } from './app.js';
import { query, truncateAll } from './db.js';

let app: INestApplication;
let mail: FakeMail;
let generator: FakeGenerator;
let rina: Awaited<ReturnType<typeof signedIn>>;
const input = { description: 'Proud of you', tone: 'emotional', recipient: 'Sam', occasion: 'Graduation' };
const generate = (body: object = input) => rina.post('/ai/generate', body);
const seedUsage = (n: number, status = 'used') =>
  query(`insert into ai_usage (user_id, tone, status) select u.id, 'friendly', $2::ai_usage_status from users u, generate_series(1, $1::int) where u.email = 'rina@example.com'`, [n, status]);

beforeAll(async () => ({ app, mail, generator } = await buildApp()));
afterAll(() => app.close());
beforeEach(async () => {
  await truncateAll();
  Object.assign(generator, { calls: [], fail: undefined, delayMs: 0 });
  rina = await signedIn(app, mail, 'rina@example.com');
});

describe('Generation inputs and output', () => {
  it('returns text and remainingToday; stores no text', async () => {
    const res = await generate();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ text: 'A emotional message', remainingToday: 19 });
    expect(await query('select status::text, tone::text from ai_usage')).toEqual([{ status: 'used', tone: 'emotional' }]);
    const cols = await query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'ai_usage'`);
    expect(cols.map((c) => c.column_name).sort()).toEqual(['created_at', 'id', 'status', 'tone', 'user_id']);
  });

  it('Description too long: 400 VALIDATION and no OpenAI call', async () => {
    const res = await generate({ ...input, description: 'x'.repeat(1001) });
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['description'] } });
    expect((await generate({ ...input, tone: 'angry' })).status).toBe(400);
    expect(generator.calls).toHaveLength(0);
  });

  it('AI call without session: 401 before any OpenAI call', async () => {
    const res = await request(app.getHttpServer()).post('/ai/generate').send(input);
    expect(res.status).toBe(401);
    expect(generator.calls).toHaveLength(0);
  });
});

describe('Only assistant inputs reach OpenAI; a Generation is a suggestion only', () => {
  it('Existing Message not sent and not changed', async () => {
    const { body } = await rina.post('/capsules', { title: 'T', message: 'My own words' });
    await generate();
    expect(generator.calls).toEqual([input]);
    expect((await rina.get(`/capsules/${body.id}`)).body.message).toBe('My own words');
  });

  it('Using it then saving sets ai_assisted', async () => {
    const { body } = await rina.post('/capsules', { title: 'T' });
    await rina.patch(`/capsules/${body.id}`, { message: 'A emotional message', aiAssisted: true });
    const [row] = await query<{ ai_assisted: boolean }>('select ai_assisted from messages where capsule_id = $1', [body.id]);
    expect(row.ai_assisted).toBe(true);
  });
});

describe('Daily AI Allowance of 20 successful Generations', () => {
  it('21st request: 429 AI_LIMIT_REACHED, no OpenAI call', async () => {
    await seedUsage(20);
    const res = await generate();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('AI_LIMIT_REACHED');
    expect(generator.calls).toHaveLength(0);
  });

  it('Parallel requests: with 19 used, at most one of 5 succeeds', async () => {
    await seedUsage(19);
    generator.delayMs = 150;
    const results = await Promise.all(Array.from({ length: 5 }, () => generate()));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 429)).toHaveLength(4);
  });

  it('reservations wait on the per-user lock, so counts never interleave', async () => {
    const [{ id }] = await query<{ id: string }>(`select id from users where email = 'rina@example.com'`);
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const holder = await pool.connect();
    await holder.query('begin');
    await holder.query(`select pg_advisory_xact_lock(hashtext('ai:' || $1))`, [id]);
    let done = false;
    const pending = generate().then((r) => ((done = true), r));
    await new Promise((r) => setTimeout(r, 300));
    expect(done).toBe(false);
    await holder.query('commit');
    expect((await pending).status).toBe(200);
    holder.release();
    await pool.end();
  });

  it('Failure not counted: timeout returns 504, error 502, both released', async () => {
    generator.fail = 'timeout';
    expect((await generate()).body.error).toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect((await generate()).status).toBe(504);
    generator.fail = 'error';
    expect((await generate()).status).toBe(502);
    generator.fail = undefined;
    expect((await generate()).body.remainingToday).toBe(19);
    expect((await query<{ n: number }>(`select count(*)::int as n from ai_usage where status = 'released'`))[0].n).toBe(3);
  });

  it('yesterday in the Home Time Zone does not count', async () => {
    await seedUsage(20);
    await query(`update ai_usage set created_at = now() - interval '2 days'`);
    expect((await generate()).status).toBe(200);
  });

  it('Client tries to release a slot: there is no route for it', async () => {
    for (const path of ['/ai/finish', '/ai/finish-generation', '/ai/reserve']) expect((await rina.post(path, { id: 1, status: 'released' })).status).toBe(404);
  });
});
