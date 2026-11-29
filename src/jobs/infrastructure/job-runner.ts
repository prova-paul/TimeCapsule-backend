import { Inject, Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { eq, sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { DB, type Database } from '../../common/database.js';
import { jobRuns } from '../../common/schema.js';

export type JobResult = 'succeeded' | 'failed' | 'skipped';

/** Runs a job under one Postgres advisory lock and records the run in job_runs (B-6). */
@Injectable()
export class JobRunner {
  private readonly logger = new Logger(JobRunner.name);

  constructor(
    private readonly pool: Pool,
    @Inject(DB) private readonly db: Database,
  ) {}

  async run(name: string, job: () => Promise<void>): Promise<JobResult> {
    // Session-level lock: it must be taken and released on the same connection.
    const lock = await this.pool.connect();
    try {
      const { rows } = await lock.query<{ ok: boolean }>('select pg_try_advisory_lock(hashtext($1)) as ok', [name]);
      if (!rows[0].ok) return 'skipped'; // another instance is running it
      const [run] = await this.db.insert(jobRuns).values({ jobName: name }).returning({ id: jobRuns.id });
      let succeeded = false;
      try {
        await job();
        succeeded = true;
      } catch (e) {
        this.logger.error(`${name} failed: ${(e as Error).name}`);
        Sentry.captureException(e);
      }
      await this.db.update(jobRuns).set({ finishedAt: sql`now()`, succeeded }).where(eq(jobRuns.id, run.id));
      await lock.query('select pg_advisory_unlock(hashtext($1))', [name]);
      return succeeded ? 'succeeded' : 'failed';
    } finally {
      lock.release();
    }
  }
}
