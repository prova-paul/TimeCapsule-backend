# Hosted on Render and Supabase, without a domain

Hosting comes back into scope (2 Dec 2026). The owner has no domain yet, so everything runs on Render's own `*.onrender.com` address. `onrender.com` is a public suffix: two Render services are two different sites to a browser, so the web app's `SameSite=Strict` refresh cookie (ADR-0007) would never reach a separately hosted API and every reload would sign the user out. So **one Render web service serves both**: the Flutter web build at `/` and the API under `/api`. Same origin, so the cookie (now scoped to `/api/auth`) works and CORS is not needed.

| Piece | Hosted |
|---|---|
| Web app + API | One Render web service from the repo-root `Dockerfile` (Flutter 3.47.7 builds the web app with `API_BASE_URL=/api`; NestJS serves it when `WEB_DIR` is set and moves its routes under `/api`). `render.yaml` lists the settings |
| Database | Supabase as PostgreSQL only, as ADR-0012: session pooler on 5432, `sslmode=verify-full` with the CA certificate as a Render secret file. Migrations run when the container starts, before the API |
| Files | Supabase Storage through its S3-compatible endpoint (free, no payment card), private bucket, 1-hour signed URLs as before; Cloudflare R2 (ADR-0008) stays supported by leaving `S3_ENDPOINT` empty. Render's disk is wiped on every deploy, so never local files |
| Email | Gmail SMTP with an app password; mail is sent from the owner's Gmail address (about 500 a day) |
| Android / iOS | Not hosted: built on a Mac and shipped as APK / AAB and IPA (`docs/mobile-release.md`), using `frontend/config/prod.json` → `https://<service>.onrender.com/api`; native sign-in unchanged (ADR-0015) |
| Local development | Unchanged (ADR-0013): no `WEB_DIR`, routes without `/api`, Postgres.app, Mailpit, local files |

The web app's security headers come from the same `web/_headers` file: the API now fills the placeholders itself (API = `'self'`, files = the storage host) and sends them on every non-API response.

Accepted for now (free plan, no domain): the service sleeps after 15 minutes idle, so the first request takes 30–60 s and the NFR-03 3-second cold load is not met after a sleep; scheduled jobs (unlock notifications, reminders, cleanup) run only while it is awake, so they are late, not lost. Render's health check uses `/` because `/api/health` answers 503 until the jobs have run. A free Supabase project pauses after about a week without use. One environment only: no staging and no approval gate (issue #2 stays open for that).

This partly supersedes ADR-0013 (hosting is in scope; local development stays as it was) and ADR-0012's plan of Cloudflare Pages for the web app and a staging project. When a domain is bought, the web app can move to its own host (`app.` and `api.` on the domain are one site) and Resend can replace Gmail.
