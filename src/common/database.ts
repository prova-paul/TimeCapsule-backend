import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { requireEnv } from './config.js';

export const DB = 'DB';
export type Database = ReturnType<typeof drizzle>;

@Global()
@Module({
  providers: [
    { provide: Pool, useFactory: () => new Pool({ connectionString: requireEnv('DATABASE_URL') }) },
    { provide: DB, inject: [Pool], useFactory: (pool: Pool) => drizzle(pool) },
  ],
  exports: [DB],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly pool: Pool) {}

  onApplicationShutdown() {
    return this.pool.end();
  }
}
