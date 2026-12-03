# TimeCapsule (backend)

> This repo holds only the backend. The frontend is in [TimeCapsule-frontend](https://github.com/prova-paul/TimeCapsule-frontend). For the steps below, clone both into one folder as `backend/` and `frontend/`.

A private web app for sealing messages and photos into Capsules that open on a chosen future date.

- `frontend/`: Flutter app for web, Android and iOS ([frontend/CLAUDE.md](frontend/CLAUDE.md))
- `backend/`: NestJS API on PostgreSQL ([backend/CLAUDE.md](backend/CLAUDE.md))
- `docs/`: Requirement PRD, Technical PRD, implementation spec, ADRs
- `GLOSSARY.md`: the domain vocabulary

## Run it locally

The MVP runs on localhost only (ADR-0013): nothing is deployed to the cloud. Needs Node 24, Flutter 3.47.7, PostgreSQL and Mailpit.

1. **Database.** With Postgres.app: `createdb timecapsule && createdb timecapsule_test`. Or, with Docker: `cd backend && docker compose up -d` (Postgres and Mailpit together).
2. **Email.** Without Docker: `brew install mailpit && mailpit`. Read every email the app sends at <http://localhost:8025>.
3. **API** (port 3000):
   ```bash
   cd backend
   npm ci
   cp .env.example .env    # with Postgres.app set DATABASE_URL=postgres://localhost/timecapsule
   npm run db:migrate
   npm run dev
   ```
   Files are saved under `backend/.local-files/`. With no `OPENAI_API_KEY`, the AI assistant returns a marked sample text.
4. **Web app** (port 8788, use Chrome):
   ```bash
   cd frontend
   flutter run -d chrome --web-port 8788 --dart-define=API_BASE_URL=http://localhost:3000
   ```
5. Sign up at <http://localhost:8788>, open the verification email in Mailpit, then log in.

`/health` answers 503 "stale" on a fresh database until each job has run once; the orphan-file cleanup runs daily at 03:00.

Android and iOS: same backend, see the run commands in `frontend/CLAUDE.md` (per-target API URL in `frontend/config/`). iOS needs full Xcode (no CocoaPods: plugins use Swift Package Manager).

Tests: `cd backend && DATABASE_URL=postgres://localhost/timecapsule_test npm test`, and `cd frontend && flutter test`. The Playwright suite and the production-like build are in `frontend/CLAUDE.md`.

## Hosting (ADR-0016)

One Render web service (free plan) serves the web app at `/` and the API at `/api`, from the TimeCapsule-backend repo's `Dockerfile` (it clones TimeCapsule-frontend for the web build); `render.yaml` lists every setting. Database and photos on Supabase (photos through its S3-compatible Storage; R2 also supported), email through Gmail. Free, no payment card. Phones use `frontend/config/prod.json`. No domain yet, so the address is `https://<service>.onrender.com`. Step-by-step account setup: `docs/hosting-setup.md`. The Android and iOS apps are not hosted: they are built on a Mac and shipped as APK/AAB and IPA, see `docs/mobile-release.md`.
