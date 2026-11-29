# Backend progress

| Ticket | Status | Tests | Notes |
|---|---|---|---|
| #1 Walking skeleton | Built, staging not set up | 5 passing (HTTP, real Postgres): health 200 after DB query; unknown route 404 `NOT_FOUND`; crash 500 `INTERNAL` with no leak; `ApiError` code + details; CORS app origin only | NestJS 12 ESM, Drizzle on `pg`, global error filter, `openapi.json` checked in CI, Dockerfile for Render. DB on Supabase (ADR-0012). Test DB: local Postgres or Compose (O-5) |
| #3 Error reporting | Built; Sentry project not set up | 3 added: Scrubbing test on `scrubEvent`; `/client-errors` forwards type + stack; oversized/malformed report refused | `@sentry/node` with `beforeSend` scrub, unexpected 500s captured, public `/client-errors` (10/min per IP) so the web CSP never needs the Sentry host. Global `ValidationPipe` (whitelist) |
| #6 Sign up, verify, log in, log out | Built; staging smoke test pending | 16 added (HTTP + real Postgres): new profile with zone + reminders, unknown zone, weak password, unverified login refused, single-use and expired verify links, resend on repeat sign-up, no leak for verified email, wrong password = unknown email, cookie flags, guard, refresh rotation + reuse revokes all, two-tab grace, no-cookie refresh, logout, rate limit `AUTH_RATE_LIMITED`, Supabase-role lockdown (CI) | Drizzle schema + migrations (`drizzle/`), lockdown migration (ADR-0012), argon2id, 15-min JWT, 30-day rotating refresh cookie (`HttpOnly; Secure; SameSite=Strict; Path=/auth`), global auth guard with `@Public()`, SMTP mail port (faked in tests; Mailpit locally), `GET /profile` |
| #7 Password reset | Built | 6 added: forgot → reset → new password works, unknown email silent, expired link leaves password, single use, reset revokes sessions, weak/same password keep the link usable | `POST /auth/forgot`, `POST /auth/reset`; 1-hour hashed links |
| #8 Profile settings and Home Time Zone | Built | 6 added: reminders off + rename + zone, email not editable, unknown zone / long name, zone list, same/weak/wrong-current password, change revokes all and re-signs this device | `PATCH /profile` (whitelisted fields), `GET /time-zones` (Postgres IANA names), `POST /auth/password`; shared `TimeZones` |
| #9 Draft: title, Category, Message and delete | Built | 11 added: create + read back, empty Draft edited freely, others get 404 on read/update/delete, owner + author are the caller, owner/status/unlock/sealed fields refused, four Categories, Custom Label only with Other and ≤ 30, title/message limits land on their field, `ck_` naming, delete removes rows, RESTRICT blocks deleting an Owner | `capsules` + `messages` tables (named checks, RESTRICT FKs), `POST/GET/PATCH/DELETE /capsules/:id` with row lock and Draft-only writes, check violations → `VALIDATION` with the field |

## Pending
- #1: first staging deploy after the human steps below.
- Auth emails share one rate-limit text; "Too many emails sent" (spec) needs a separate signal if wanted.

## Blockers
- Sentry: create the project; set `SENTRY_DSN` and `SENTRY_ENVIRONMENT` in Render (human step).
- Staging secrets for #6: Render env `JWT_SECRET`, `APP_URL`, `SMTP_URL` (Resend SMTP), `MAIL_FROM`; GitHub `staging` secrets `DATABASE_URL` (session pooler, `sslrootcert=/tmp/supabase-ca.crt`) and `SUPABASE_CA_CERT` for the migrate step (human step).
- Staging needs (human steps): a Supabase project (Data API off, auto-expose off, SSL enforced, root cert downloaded); a Render Docker service (root `backend/`, auto-deploy off) with env `DATABASE_URL` (session pooler, see `.env.example`), `CORS_ORIGINS` and the cert as secret file `supabase-ca.crt`; the API domain; GitHub secret `RENDER_DEPLOY_HOOK_URL`.
