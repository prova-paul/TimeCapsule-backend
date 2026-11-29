import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { Public } from '../../common/auth.guard.js';
import { DB, type Database } from '../../common/database.js';

class HealthResponse {
  @ApiProperty({ example: 'ok' })
  status!: string;
}

@Public()
@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  @ApiOkResponse({ type: HealthResponse })
  async check(): Promise<HealthResponse> {
    await this.db.execute(sql`select 1`);
    return { status: 'ok' };
  }
}
