import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { FileStorage } from '../../common/storage/file-storage.js';
import { JobRunner } from '../infrastructure/job-runner.js';

const PREFIXES = ['covers/', 'photos/', 'avatars/'];
const MIN_AGE_MS = 24 * 3600_000; // younger files may belong to an upload still in flight

/** D-16: deletes stored files no row points at, older than 24 h. No HTTP route can start it. */
@Injectable()
export class CleanupOrphanFilesJob {
  constructor(
    private readonly runner: JobRunner,
    private readonly storage: FileStorage,
    @Inject(DB) private readonly db: Database,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'cleanup-orphan-files' })
  run() {
    return this.runner.run('cleanup-orphan-files', async () => {
      const { rows } = await this.db.execute<{ path: string }>(sql`
        select cover_path as path from capsules where cover_path is not null
        union select storage_path from photos
        union select avatar_path from profiles where avatar_path is not null`);
      const referenced = new Set(rows.map((r) => r.path));
      const cutoff = Date.now() - MIN_AGE_MS;
      for (const prefix of PREFIXES) {
        for (const { key, lastModified } of await this.storage.list(prefix)) {
          if (!referenced.has(key) && lastModified.getTime() < cutoff) await this.storage.delete(key);
        }
      }
    });
  }
}
