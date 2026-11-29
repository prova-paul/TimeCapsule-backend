# Backend progress

| Ticket | Status | Tests | Notes |
|---|---|---|---|
| #1 Walking skeleton | Built, staging not set up | 5 passing (HTTP, real Postgres): health 200 after DB query; unknown route 404 `NOT_FOUND`; crash 500 `INTERNAL` with no leak; `ApiError` code + details; CORS app origin only | NestJS 12 ESM, Drizzle on `pg`, global error filter, `openapi.json` checked in CI, Dockerfile for Render. DB on Supabase (ADR-0012). Test DB: local Postgres or Compose (O-5) |
| #3 Error reporting | Built; Sentry project not set up | 3 added: Scrubbing test on `scrubEvent`; `/client-errors` forwards type + stack; oversized/malformed report refused | `@sentry/node` with `beforeSend` scrub, unexpected 500s captured, public `/client-errors` (10/min per IP) so the web CSP never needs the Sentry host. Global `ValidationPipe` (whitelist) |

## Pending
- #1: first staging deploy after the human steps below.
- Drizzle migrations (drizzle-kit) arrive with the first table: the first one revokes default privileges from `anon`, `authenticated`, `service_role` (ADR-0012), and the deploy job gains a migrate step.

## Blockers
- Sentry: create the project; set `SENTRY_DSN` and `SENTRY_ENVIRONMENT` in Render (human step).
- Staging needs (human steps): a Supabase project (Data API off, auto-expose off, SSL enforced, root cert downloaded); a Render Docker service (root `backend/`, auto-deploy off) with env `DATABASE_URL` (session pooler, see `.env.example`), `CORS_ORIGINS` and the cert as secret file `supabase-ca.crt`; the API domain; GitHub secret `RENDER_DEPLOY_HOOK_URL`.
