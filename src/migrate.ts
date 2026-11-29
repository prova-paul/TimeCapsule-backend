import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { requireEnv } from './common/config.js';

/** Applies drizzle/ migrations; the deploy job runs this before the API deploys (ADR-0012). */
export async function runMigrations(connectionString = requireEnv('DATABASE_URL')) {
  const pool = new Pool({ connectionString });
  try {
    await migrate(drizzle(pool), { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) await runMigrations();
