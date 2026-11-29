import { Pool } from 'pg';

/** Empties every table between test files. */
export async function truncateAll() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query<{ t: string }>(`select string_agg(quote_ident(tablename), ', ') as t from pg_tables where schemaname = 'public'`);
  if (rows[0].t) await pool.query(`truncate ${rows[0].t} cascade`);
  await pool.end();
}

export async function query<T extends object>(sql: string, params: unknown[] = []) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    return (await pool.query<T>(sql, params)).rows;
  } finally {
    await pool.end();
  }
}
