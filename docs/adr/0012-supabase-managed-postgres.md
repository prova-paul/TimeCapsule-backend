# Supabase as managed PostgreSQL only

> **Now in use (ADR-0016, 2 Dec 2026)**, with one project only (no staging yet); the web app is served by the API's Render service instead of Cloudflare Pages.

Deferred by ADR-0013: the MVP uses local PostgreSQL only. This ADR describes the planned host once hosting is back in scope.

Partly supersedes ADR-0006: the NestJS + Drizzle choice stands, but the database is hosted on Supabase instead of Render Postgres. The API stays an always-on Docker service on Render. Supabase is used **only as PostgreSQL**: no Supabase Auth, Data API (PostgREST), Storage, Edge Functions or Realtime. Those stay replaced by ADR-0007 – ADR-0009.

- One Supabase project per environment (staging, production). Development and tests use a local Postgres (Postgres.app or `backend/docker-compose.yml`), never Supabase.
- The API connects through the **session pooler** (`aws-…pooler.supabase.com:5432`, user `postgres.<ref>`), because Render reaches only IPv4 and the direct host is IPv6-only without the IPv4 add-on. Never the transaction pooler (6543): it drops session-level advisory locks, which the jobs need, and prepared statements.
- TLS: `DATABASE_URL` ends in `?sslmode=verify-full&sslrootcert=<path>`, with Supabase's server root certificate (Database Settings › SSL Configuration) mounted as a Render secret file. SSL enforcement is on.
- The Data API is **turned off** in every project, and "Automatically expose new tables" is off. As a backstop the first migration runs `alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;` (only where those roles exist), and every table migration revokes the same roles.
- Migrations: Drizzle, run by the deploy job against the environment's database before the API deploys.

We chose Supabase for its managed backups, dashboard and free staging tier. Known cost: free projects pause after about a week idle, so staging health may fail until it is resumed.
