# Backend (NestJS)

> Requirements: `docs/implementation-spec.md` (apply TPRD §0 to any Supabase wording). Vocabulary: `GLOSSARY.md`. Decisions: ADR-0006 – ADR-0013.

## Architecture

- **NestJS**, one module per feature: `auth`, `profile`, `capsules`, `photos`, `ai`, `notifications`, `jobs`, `health`. Light Clean Architecture (ADR-0011) inside each module:
  - `domain/`: entity types, pure rules (take `now` as an argument), ports as abstract classes for outside services only (R2, mail, OpenAI).
  - `application/`: the service = use cases.
  - `infrastructure/`: Drizzle repository (concrete class, no interface) and port adapters.
  - `presentation/`: controller and DTOs.
  - `src/common/`: auth guard, error filter, database, config. Dependencies point to `domain/`; a layer file exists only when it holds real code.
- **PostgreSQL + Drizzle** (ADR-0006). Schema = TPRD §5. Check constraints named `ck_<table>__<column>__<rule>`. The `capsules_immutable` and `photos_limit` triggers live in custom SQL migrations.
- **Access** (ADR-0009): every Capsule route goes through `CapsuleAccess` (member / can read content), using database `now()` only. Global auth guard; public routes: sign-up, login, verify, reset, health. DTOs whitelist client-writable fields; `status`, `unlock_at`, `capsule_time_zone`, `sealed_at`, `owner_id` and link columns are set only by server code. Hidden Capsules return 404 `CAPSULE_NOT_FOUND`.
- **Auth** (ADR-0007): argon2id; 15-min JWT access token; 30-day rotating refresh token, hashed in Postgres, sent as `HttpOnly` `Secure` `SameSite=Strict` cookie (native clients with `X-Client: native` get and send it in the body instead, ADR-0015); verify link 24 h, reset 1 h; rate-limited auth routes. Account emails over SMTP (Mailpit; Resend once hosted). Never email Recipients (ADR-0001).
- **Files** (ADR-0008, ADR-0013): local disk for the MVP, Cloudflare R2 later; uploads through the API with all checks before storing; reads by 1-hour pre-signed URLs after the access check.
- **Jobs**: `@nestjs/schedule` in-process, one Postgres advisory lock per job, each run recorded in `job_runs` for `health`.
- **Errors** (ADR-0010): one global filter returns `{ "error": { "code", "message", "details"? } }` with the listed codes.
- **API**: REST, camelCase JSON; `openapi.json` generated from the code and committed; CI fails if it is out of date.
- **Secrets** (env only, never in the client): database URL, JWT secret, R2 keys, OpenAI key, SMTP, Sentry DSN.
- **Hosting** (ADR-0016): one Render service from this repo's `Dockerfile` (`render.yaml`; it clones TimeCapsule-frontend for the web build); with `WEB_DIR` set it serves the web build at `/` and moves every route under `/api` (cookie path `/api/auth`); migrations run at container start; database on Supabase (ADR-0012). Local development: everything on localhost (ADR-0013). Local PostgreSQL, Mailpit for email, `LocalFileStorage` (disk + signed `/local-files/:key` URLs) unless `R2_BUCKET` is set, and `LocalSampleGenerator` unless `OPENAI_API_KEY` is set. Migrations must run on plain PostgreSQL. Later: Render for the API and Supabase as database only (ADR-0012: session pooler on 5432, `sslmode=verify-full`, Data API off; the `0001` lockdown migration is a no-op without Supabase's roles). Tests never touch Supabase.

## Commands

ESM (`"type": "module"`, relative imports end in `.js`), Node 24, tests on Vitest + SWC.

```bash
docker compose up -d      # Postgres + Mailpit (O-5); or Postgres.app + `brew install mailpit && mailpit`
cp .env.example .env      # Postgres.app: DATABASE_URL=postgres://localhost/timecapsule
npm run db:migrate
npm run dev               # build and start on :3000
npm run typecheck
DATABASE_URL=postgres://postgres:postgres@localhost:5432/timecapsule_test npm test
npm run openapi           # regenerate openapi.json and commit it; CI fails if stale
```

Errors: throw `ApiError(status, code, message, details?)` from `src/common/api-error.ts`; anything else becomes 500 `INTERNAL`.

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

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `prova-paul/TimeCapsule`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at repo root (same copy in both repos: change it in both). See `docs/agents/domain.md`.

## Other repo

The frontend lives in `prova-paul/TimeCapsule-frontend`. Clone both side by side as `backend/` and `frontend/` so paths in docs match.
