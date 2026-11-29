import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { requireEnv } from './config.js';
import { TimeZones } from './time-zones.js';

import { DB } from './db-token.js';

export { DB, type Database } from './db-token.js';

@Global()
@Module({
  providers: [
    { provide: Pool, useFactory: () => new Pool({ connectionString: requireEnv('DATABASE_URL') }) },
    { provide: DB, inject: [Pool], useFactory: (pool: Pool) => drizzle(pool) },
    TimeZones,
  ],
  exports: [DB, Pool, TimeZones],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly pool: Pool) {}

  onApplicationShutdown() {
    return this.pool.end();
  }
}
