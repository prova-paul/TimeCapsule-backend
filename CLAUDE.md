# Backend (NestJS)

> Requirements: `../docs/implementation-spec.md` (apply TPRD §0 to any Supabase wording). Vocabulary: `../GLOSSARY.md`. Decisions: ADR-0006 – ADR-0010.

## Architecture

- **NestJS**, one module per feature: `auth`, `profile`, `capsules`, `photos`, `ai`, `notifications`, `jobs`, `health`. Inside a module: controller → service → Drizzle queries. No extra layers.
- **PostgreSQL + Drizzle** (ADR-0006). Schema = TPRD §5. Check constraints named `ck_<table>__<column>__<rule>`. The `capsules_immutable` and `photos_limit` triggers live in custom SQL migrations.
- **Access** (ADR-0009): every Capsule route goes through `CapsuleAccess` (member / can read content), using database `now()` only. Global auth guard; public routes: sign-up, login, verify, reset, health. DTOs whitelist client-writable fields; `status`, `unlock_at`, `capsule_time_zone`, `sealed_at`, `owner_id` and link columns are set only by server code. Hidden Capsules return 404 `CAPSULE_NOT_FOUND`.
- **Auth** (ADR-0007): argon2id; 15-min JWT access token; 30-day rotating refresh token, hashed in Postgres, sent as `HttpOnly` `Secure` `SameSite=Strict` cookie; verify link 24 h, reset 1 h; rate-limited auth routes. Account emails over SMTP (Mailpit locally, Resend otherwise). Never email Recipients (ADR-0001).
- **Files** (ADR-0008): Cloudflare R2, one private bucket per environment; uploads through the API with all checks before storing; reads by 1-hour pre-signed URLs after the access check.
- **Jobs**: `@nestjs/schedule` in-process, one Postgres advisory lock per job, each run recorded in `job_runs` for `health`.
- **Errors** (ADR-0010): one global filter returns `{ "error": { "code", "message", "details"? } }` with the listed codes.
- **API**: REST, camelCase JSON; `openapi.json` generated from the code and committed; CI fails if it is out of date.
- **Secrets** (env only, never in the client): database URL, JWT secret, R2 keys, OpenAI key, SMTP, Sentry DSN.
- **Hosting**: Render, always-on Docker service + Render Postgres, staging and production.

## Commands

Created in ticket #1 (NestJS skeleton). Test database setup is decided there (O-5).

## Testing: strict TDD, one ticket at a time

1. Work on **one ticket** at a time, in blocker order.
2. For each small behaviour in that ticket:
   1. **Write the test first**, at a seam agreed for this ticket.
   2. **Run it and confirm it fails**, for the expected reason.
   3. Write only enough code to make it pass, then run it again.
   4. If a test that should fail passes at once, prove it can fail (break the input once), then restore it.
3. Write **only the tests this ticket needs** (its acceptance scenarios). Never create test files for later tickets.
4. Fix every failure before the part counts as done. No separate testing phase; refactor at `/code-review`.
5. After each part, update `progress.md`: what was built, which tests were added, pass/fail, blockers.

Test types, used only when the ticket needs them: integration tests through the HTTP API against a real test database (access rules, sealing, jobs); unit tests for pure logic only (e.g. Unlock Moment math). External services (OpenAI, email, file storage) are faked at their boundary.
