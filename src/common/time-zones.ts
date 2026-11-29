import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DB, type Database } from './db-token.js';

/** IANA zones as PostgreSQL knows them, the same source `AT TIME ZONE` uses. */
@Injectable()
export class TimeZones {
  constructor(@Inject(DB) private readonly db: Database) {}

  async isKnown(zone: string) {
    const { rows } = await this.db.execute(sql`select 1 from pg_timezone_names where name = ${zone}`);
    return rows.length > 0;
  }

  /** Region/City names plus UTC, for the picker (no posix/, Etc/ or legacy aliases). */
  async list(): Promise<string[]> {
    const { rows } = await this.db.execute<{ name: string }>(sql`
      select name from pg_timezone_names
      where name ~ '^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)/' or name = 'UTC'
      order by name collate "C"`);
    return rows.map((r) => r.name);
  }
}
