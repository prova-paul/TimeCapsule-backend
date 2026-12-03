# NestJS backend on PostgreSQL, accessed through Drizzle


Hosting (Render) deferred by ADR-0013: the MVP runs on localhost.
Database hosting partly superseded by ADR-0012 (Supabase as managed PostgreSQL only; the API stays on Render).

The backend moves from Supabase (PostgREST, Edge Functions, Auth, pg_cron) to a separate NestJS service; the Flutter web app talks only to its HTTP API and never to the database. We keep PostgreSQL because the approved schema (TPRD §5) relies on it: enums, named check constraints, `ON CONFLICT DO NOTHING`, the `capsules_immutable` and `photos_limit` triggers, and `AT TIME ZONE` for the Unlock Moment. We use Drizzle for schema, queries and migrations because it declares named check constraints natively and supports row locks, `ON CONFLICT` and raw SQL without dropping out of the ORM; the two triggers live in custom SQL migrations. Prisma was rejected because check constraints, triggers, row locks and time-zone expressions would all end up in raw SQL anyway; TypeORM for weaker typing; Kysely for having no schema model. Hosting: an always-on Docker service and managed Postgres on Render, separate for staging and production, deployed by GitHub Actions behind the production approval gate.
