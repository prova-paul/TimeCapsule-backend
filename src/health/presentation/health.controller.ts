import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiServiceUnavailableResponse } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import type { Response } from 'express';
import { Public } from '../../common/auth.guard.js';
import { DB, type Database } from '../../common/database.js';

class HealthResponse {
  @ApiProperty({ enum: ['ok', 'stale'] })
  status!: string;
  @ApiPropertyOptional({ type: [String], description: 'Job names only' })
  jobs?: string[];
}

/** Polled by the uptime monitor (D-15). Public; returns nothing beyond job names. */
@Public()
@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  @ApiOkResponse({ type: HealthResponse })
  @ApiServiceUnavailableResponse({ type: HealthResponse })
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthResponse> {
    const { rows } = await this.db.execute<{ name: string }>(sql`
      select j.name from (values
        ('notify-unlocked-capsules', interval '5 minutes'),
        ('create-reminders', interval '30 minutes'),
        ('cleanup-orphan-files', interval '26 hours')) as j(name, max_age)
      where not exists (
        select 1 from job_runs r where r.job_name = j.name and r.succeeded and r.finished_at > now() - j.max_age)
      order by j.name`);
    if (!rows.length) return { status: 'ok' };
    res.status(503);
    return { status: 'stale', jobs: rows.map((r) => r.name) };
  }
}
