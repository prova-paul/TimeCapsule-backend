import { Pool } from 'pg';
import { runMigrations } from '../src/migrate.js';

/** Fresh schema per run on the test database; never point DATABASE_URL at Supabase here. */
export default async function setup() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL to a local test database');
  const pool = new Pool({ connectionString: url });
  await pool.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public');
  // CI mimics Supabase's API roles so the lockdown migration is tested (ADR-0012).
  if (process.env.CREATE_SUPABASE_ROLES) {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      await pool.query(`do $$ begin if not exists (select 1 from pg_roles where rolname = '${role}') then create role ${role}; end if; end $$`);
      await pool.query(`grant usage on schema public to ${role}`);
    }
    await pool.query('alter default privileges in schema public grant all on tables to anon, authenticated, service_role');
  }
  await pool.end();
  await runMigrations(url);
}
