import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { query, truncateAll } from './db.js';

let app: INestApplication;
const health = () => request(app.getHttpServer()).get('/health');
const succeeded = (job: string, ago: string) =>
  query(`insert into job_runs (job_name, started_at, finished_at, succeeded) values ($1, now() + $2::interval, now() + $2::interval, true)`, [job, ago]);

beforeAll(async () => ({ app } = await buildApp()));
afterAll(() => app.close());
beforeEach(truncateAll);

describe('Scheduled-job health endpoint', () => {
  it('200 ok when every job succeeded recently; no login needed', async () => {
    await succeeded('notify-unlocked-capsules', '-1 minute');
    await succeeded('create-reminders', '-20 minutes');
    await succeeded('cleanup-orphan-files', '-25 hours');
    const res = await health();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('Stalled unlock job: 503 with only the job names', async () => {
    await succeeded('notify-unlocked-capsules', '-6 minutes');
    await succeeded('create-reminders', '-20 minutes');
    await succeeded('cleanup-orphan-files', '-1 hour');
    const res = await health();
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'stale', jobs: ['notify-unlocked-capsules'] });
  });

  it('a failed run does not count; a fresh database is stale for every job', async () => {
    await query(`insert into job_runs (job_name, finished_at, succeeded) values ('create-reminders', now(), false)`);
    const res = await health();
    expect(res.body).toEqual({ status: 'stale', jobs: ['cleanup-orphan-files', 'create-reminders', 'notify-unlocked-capsules'] });
  });
});
