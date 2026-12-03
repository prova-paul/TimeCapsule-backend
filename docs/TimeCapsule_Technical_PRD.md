# Technical Product Requirements Document (Technical PRD) – MVP

**Version:** 2.0 \| **Date:** 29 November 2026 (v2.0: backend moved from Supabase to NestJS, see §0) \| **Scope:** Initial MVP

**Source:** TimeCapsule PRD – MVP v1.0 (17 November 2026), plus the resolved decisions in Appendix A, `GLOSSARY.md` and `docs/adr/`

**Audience:** Flutter developers, NestJS developers, QA engineers, technical leads

This document explains **how** to build what the Requirement PRD describes. Requirement IDs (FR, BR, NFR) refer to the Requirement PRD. Decision IDs (D-01 … D-23) refer to Appendix A. Domain terms (**Owner**, **Linked Recipient**, **Unlock Moment** …) are defined in `GLOSSARY.md`. Items still open are listed in §13.

## Scope change: localhost-only MVP (30 Nov 2026, read first)

The MVP is developed and tested on localhost only (ADR-0013). Wherever this document names staging, production, Render, Cloudflare Pages, Resend, Supabase projects or a deploy step, that part is **deferred**, not deleted. Locally: Flutter web on `localhost:8788`, NestJS on `localhost:3000`, a local PostgreSQL, Mailpit for email, files on local disk through signed URLs, and a local sample text when no OpenAI key is set. Supabase stays a possible future PostgreSQL host; the migrations run on plain PostgreSQL. Setup: `backend/CLAUDE.md` and `frontend/CLAUDE.md`.

## Scope change: hosted on Render and Supabase (2 Dec 2026, read first)

Hosting is back (ADR-0016), without a domain: one Render web service serves the web build at `/` and the API under `/api` (same origin, so the `SameSite=Strict` cookie works, now on path `/api/auth`); PostgreSQL on Supabase (ADR-0012, one project, no staging); files on Supabase Storage (S3 endpoint; R2 still supported); email via Gmail SMTP instead of Resend; native apps use `config/prod.json`. Free plan: sleeps after 15 min (cold start 30–60 s, jobs late while asleep, NFR-03 not met after a sleep). Cloudflare Pages, staging, the approval gate and Resend stay deferred until a domain exists. Local development is unchanged (ADR-0013).

## Scope change: native Android and iOS apps (1 Dec 2026, read first)

The same Flutter codebase now also builds native Android and iOS apps (PRD v1.2, ADR-0013, ADR-0015). Same API, database, accounts and business rules; the web app is unchanged. What differs on native:

| Area | Web | Android / iOS |
|---|---|---|
| Refresh token | `HttpOnly` cookie (ADR-0007) | Response body for clients sending `X-Client: native`, kept in `flutter_secure_storage` (ADR-0015) |
| API base URL | `config/web.json` → `localhost:3000` | `config/android-emulator.json` → `10.0.2.2:3000`, `config/ios-simulator.json` → `localhost:3000`, `config/device.json` → Mac LAN IP (not committed) |
| Plain HTTP (local only) | n/a | Android: debug manifest `usesCleartextTraffic`; iOS: ATS `NSAllowsLocalNetworking` |
| Image picking | Browser file chooser | `image_picker` (HEIC converted to JPEG) |
| Home Time Zone detection | Browser IANA zone | `flutter_timezone` |
| Timeline view prefs | `localStorage` | `shared_preferences` |
| Layout | Mobile design (`04-mobile-app.html`) in a centred 440 px column | Same screens, full width, safe areas |
| Back | Browser history | Android back on any signed-in page except Home goes Home (like the header arrow); on Home it closes the app |
| Notifications | Loaded when the app opens | Also fetched again when the app comes back from the background (it stays alive there) |
| Floating bars | 120 px room under the bottom nav / editor bar | Room grows with the system navigation bar; the editor's Save/Seal bar hides while the keyboard is open |

Platform code sits only behind conditional imports (`*_web.dart` / native files) and Riverpod providers; no `kIsWeb` checks in features. Deferred with hosting: App Links / Universal Links (email links open the web app), push notifications (PRD §6.3 keeps notifications in-app only), store releases. Playwright stays web-only; native is checked by Flutter tests and manual runs on emulator, simulator and a phone.

## 0. Backend change in v2.0 (read first)

On 29 November 2026 the backend moved from Supabase to a separate **NestJS** service (ADR-0006 – ADR-0010). Product behaviour, business rules, the data model (§5) and every user-facing text are **unchanged**. Where a later section names a Supabase mechanism, read it through this table: the **rule stays**, only **where it runs** changes. Earlier text is kept for history.

| v1.3 (Supabase) | v2.0 (NestJS) | Decision |
|---|---|---|
| Supabase Auth (sign-up, verify, login, reset, JWT) | NestJS auth: argon2id hashes, 15-min access token in memory, 30-day rotating refresh token in an `HttpOnly` `SameSite=Strict` cookie, hashed single-use verify (24 h) and reset (1 h) links, rate-limited routes | ADR-0007 |
| Supabase Auth emails | SMTP (Mailpit locally; Resend once hosted, ADR-0013). Recipients are still never emailed | ADR-0001, ADR-0007 |
| PostgREST tables and RPCs (`seal_capsule`, `mark_capsule_opened`, `mark_notification_read`, `server_time`) | NestJS REST endpoints with the same behaviour and error codes; paths and bodies in the committed `backend/openapi.json` | ADR-0006 |
| Edge Functions (`generate-message`, `delete-capsule`, `cleanup-orphan-files`, `health`) | NestJS routes and services with the same contracts; `health` stays unauthenticated | ADR-0006 |
| RLS, column privileges, security-definer helpers (`is_capsule_member`, `can_read_content`) | One `CapsuleAccess` service with the same rules, database `now()` as the only clock, auth guard on every route except sign-up, login, verify, reset and health, request bodies limited to client-writable fields | ADR-0009 |
| Triggers `capsules_immutable`, `photos_limit`, check constraints, foreign keys | **Kept** in PostgreSQL as a backstop | ADR-0009 |
| Triggers `handle_new_user`, recipient linking, email normalisation | Done by backend services at sign-up, verification and sealing (normalising may stay a trigger) | ADR-0006 |
| Supabase Storage buckets, Storage RLS, signed URLs | One private Cloudflare R2 bucket per environment with per-kind prefixes; uploads go through the API, which checks owner, Draft, real file type, size and the 30-Photo limit; reads use 1-hour pre-signed URLs issued after the access check | ADR-0008 |
| `pg_cron` + `pg_net` + Vault; `cron.job_run_details` | `@nestjs/schedule` inside the backend, one Postgres advisory lock per job, each run recorded in a `job_runs` table that `health` reads | B-6 (29 Nov 2026) |
| PostgREST error body (ADR-0005) | One shape `{ "error": { "code", "message", "details"? } }` from a global filter, with the project's own codes | ADR-0010 |
| `supabase_flutter` in the app | `dio` and hand-written repositories against `backend/openapi.json` | 29 Nov 2026 |
| Supabase projects (staging, production) | Render: always-on Docker service per environment; PostgreSQL on Supabase, one project per environment, database only (ADR-0012); frontend stays on Cloudflare Pages; app and API on subdomains of one owned domain. **Deferred: the MVP runs on localhost** | ADR-0006, ADR-0007, ADR-0012, ADR-0013 |
| pgTAP and the Supabase CLI | Backend integration tests through the HTTP API against a real test Postgres; exact local setup is decided in ticket #1 | 29 Nov 2026 |
| Client receives Supabase URL and anon key | Client receives only the public API base URL; CSP `connect-src` allows the API host, `img-src` the R2 host | ADR-0006 |

Code layout for each side is in `frontend/CLAUDE.md` and `backend/CLAUDE.md`.

## 1. Overview

- Build a responsive Flutter web app on **Supabase only** – no custom server. Scope: FR-01 to FR-07, BR-01 to BR-07, NFR-01 to NFR-04. No Admin role.

- Notifications are **in-app only**. The only emails are Supabase Auth account emails (verification, password reset). TimeCapsule never contacts a Recipient outside the app; the Owner sends the **Invite Message** themselves (ADR-0001).

| **Rule** | **What developers must do** |
|----|----|
| **Server decides access** | Gate all capsule content with RLS comparing now() to unlock_at. Never trust the client clock or a job for access. |
| **Unlocked is derived, never stored** | Stored status is only draft or sealed. Unlocked and Upcoming are always computed from unlock_at and server time (ADR-0002). |
| **Sealed capsules never change** | The client role cannot write protected columns; a trigger rejects any update of a non-draft capsule (ADR-0003). |
| **Deny by default** | Enable RLS on every table and bucket. Grant only what §6 lists. |
| **No secrets in the client** | Ship only the Supabase URL and anon key. Keep the service-role and OpenAI keys in Edge Function secrets. |
| **No content leaks** | Never put capsule content in notifications, logs, error reports or OpenAI calls (BR-04). |

### 1.1 Clarifications and approved extensions

These do not change the Requirement PRD; they record how it is interpreted and the small additions approved on 29 November 2026.

| **Topic** | **Clarification or extension** | **Decision** |
|----|----|----|
| Recipients without an account | After sealing, the Owner gets a copyable **Invite Message** (also available later from the capsule's page); the seal confirmation warns that TimeCapsule will not contact the Recipient | D-01, D-22 |
| Time zone | The Home Time Zone is editable in Profile Settings (extension to FR-01) | D-04 |
| Category | Four fixed categories; "Other" requires a Custom Label | D-05 |
| Own email as "Someone else" | Blocked; the Owner must choose "Myself" | D-21 |
| BR-07 "20 requests per day" | Means 20 **successful** Generations per calendar day in the Home Time Zone; failed attempts are not counted | D-07, D-08 |
| Req PRD §9.1 "unlocked date" | Satisfied by unlock_at (the Unlock Moment); no separate column is stored | D-10 |
| NFR-03 "screens load within 3 s" | Read strictly: every screen, including the first cold visit (confirmation pending, §13) | D-13 |

## 2. System Architecture

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

```mermaid
flowchart TB
    Browser["Browser<br/>(mobile, tablet, desktop)"]
    CF["Cloudflare Pages<br/>Flutter web static build<br/>+ security headers"]
    subgraph SB["Supabase project"]
        Auth["Supabase Auth<br/>sign-up, login, sessions"]
        Rest["PostgREST<br/>REST + RPC"]
        Storage["Supabase Storage<br/>private buckets, signed URLs"]
        Edge["Edge Functions<br/>generate-message, delete-capsule,<br/>cleanup-orphan-files, health"]
        Cron["pg_cron<br/>unlock notifications, reminders,<br/>daily cleanup trigger"]
        DB[("PostgreSQL<br/>RLS, privileges, triggers, functions")]
    end
    OpenAI["OpenAI API"]
    Sentry["Sentry<br/>error tracking (scrubbed)"]
    Monitor["Uptime monitor"]

    Browser -->|HTTPS| CF
    Browser -->|HTTPS + user JWT| Auth
    Browser -->|HTTPS + user JWT| Rest
    Browser -->|HTTPS + user JWT| Storage
    Browser -->|HTTPS + user JWT| Edge
    Browser -. errors .-> Sentry
    Edge -. errors .-> Sentry
    Rest --> DB
    Storage --> DB
    Edge --> DB
    Edge --> Storage
    Edge -->|HTTPS, server-side secret| OpenAI
    Cron --> DB
    Cron -->|pg_net, daily| Edge
    Monitor -->|every 5 min| Edge
```

Figure 1. System Architecture

| **Layer** | **Technology** | **Use it for** |
|----|----|----|
| **Frontend** | Flutter web + supabase_flutter + Riverpod | One responsive web build (ADR-0004) |
| **API** | PostgREST (REST + RPC) | CRUD under RLS; RPC for state changes |
| **Server logic** | Edge Functions (TypeScript) | Anything that needs a secret, the Storage API or an external call |
| **Database** | PostgreSQL | Schema, constraints, column privileges, RLS, triggers, pg_cron jobs |
| **Auth** | Supabase Auth | Email + password, verification, reset, JWT sessions |
| **Files** | Supabase Storage | Private buckets for covers, photos, avatars |
| **AI** | OpenAI API | Called only from generate-message |
| **Observability** | Sentry + uptime monitor | Client and Edge Function errors; scheduled-job health (§9.1) |
| **Testing** | Playwright, pgTAP | End-to-end tests on the web build; database access tests |
| **Hosting** | Cloudflare Pages | Static web build over HTTPS with CDN; staging and production projects |
| **CI/CD** | GitHub Actions | Pipeline in §11, with a manual approval gate before production |

## 3. Frontend (Flutter Web)

> **ADR-0011:** layers are now domain / data / presentation per feature, with repositories behind a domain contract. The layer line below is the original.

- **Layers:** screens/widgets → controllers (Riverpod notifiers) → repositories (wrap supabase_flutter) → models. Widgets must never call Supabase directly. Use **one** notifier style throughout, fixed in the first implementation ticket (ADR-0004).

- **Routing:** declarative router (e.g. go_router) with an auth guard. Public routes: Landing, Sign up, Log in, Forgot password, auth callback, Reset password. All others need a session.

- **Design system:** Material 3 as the base, themed from the **Soft Rose & Ivory** tokens in §14, all defined in one theme file. Shared components used by every feature: **StatusBadge**, **Countdown**, **CapsuleCard**, **ConfirmDialog**, **CharacterCounter**. Before feature work, a throwaway UI prototype explores layouts for the Timeline, capsule card and Capsule Details within the §14 tokens (D-20).

- **UI rules:** status badge and countdown on every capsule card; confirmation dialog before seal and delete; inline validation; a live character counter appears once a field reaches 80% of its limit (§9.2); loading, empty and error states on every screen; render user text as plain text (no HTML).

| **Feature module** | **Screens** | **Module** |
|----|----|----|
| **auth, profile** | Landing, Sign up, Log in, Forgot/Reset password, Profile Settings (incl. Home Time Zone) | M-01 |
| **capsule_editor** | Create / Edit Capsule (incl. recipient picker, seal confirmation, Invite Message panel) | M-02 |
| **ai_assistant** | AI Message Assistant | M-03 |
| **photos** | Photo picker and gallery | M-04 |
| **capsule_details** | Capsule Details – Locked / Unlocked (Owner view offers the Invite Message again) | M-02, M-05 |
| **notifications** | Bell with unread count, Notifications screen | M-06 |
| **timeline** | Memory Timeline (Home) | M-07 |
| **core** | Theme and design tokens, shared components, routing, errors, server-time offset, error reporting | Shared |

## 4. Backend Components

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

| **Type** | **Name** | **Purpose** |
|----|----|----|
| **RPC** | seal_capsule | Validate and seal a draft in one transaction (§7.2) |
| **RPC** | mark_capsule_opened | Set first_opened_at on first view after unlock |
| **RPC** | mark_notification_read | Mark one notification read |
| **RPC** | server_time | Return server now() for countdowns |
| **Function** | reserve_ai_generation, finish_ai_generation | Race-free Daily AI Allowance; executable by the service role only (§7.3) |
| **Helper** | is_capsule_member, can_read_content | security definer RLS helpers (§6.3) |
| **Trigger** | handle_new_user | Create profile on sign-up, with browser IANA time zone as home_time_zone |
| **Trigger** | Recipient linking | Link recipients on account verification and on seal; create Catch-up Notifications (§6.2) |
| **Trigger** | capsules_immutable | Reject any update of a non-draft capsule (ADR-0003) |
| **Trigger** | photos_limit | Block the 31st photo |
| **Trigger** | Email normalisation | Store recipient emails trimmed and lower-case |
| **Edge Function** | generate-message | OpenAI call using the Daily AI Allowance (holds OPENAI_API_KEY) |
| **Edge Function** | delete-capsule | Permanent delete of files and rows (uses service role) |
| **Edge Function** | cleanup-orphan-files | Delete stored files with no database row, older than 24 hours (§7.4) |
| **Edge Function** | health | Unauthenticated job-health check for the uptime monitor (§9.1) |
| **pg_cron** | notify-unlocked-capsules | Every minute: insert unlocked notifications for capsules whose Unlock Moment has passed. Writes nothing to capsules |
| **pg_cron** | create-reminders | Every 15 minutes: create 7-day and 1-day reminders |
| **pg_cron** | cleanup-orphan-files | Daily: call the cleanup Edge Function through pg_net with a secret from Vault |

## 5. Data Model

All tables live in public with RLS on. Default columns: id uuid PK (gen_random_uuid()), created_at timestamptz (now()); editable tables add updated_at.

**Enums:** capsule_status = draft, sealed (Unlocked and Upcoming are derived, never stored – ADR-0002) · capsule_category = personal, celebration, relationship, other · message_tone = emotional, motivational, friendly, inspirational · notification_type = sealed, reminder_7d, reminder_1d, unlocked · ai_usage_status = reserved, used, released.

![Diagram: Data Model](assets/technical_prd/media/image2.png "Data Model")

Figure 2. Data Model

| **Table** | **Column** | **Type** | **Constraints / notes** |
|----|----|----|----|
| **profiles** | id | uuid | PK, FK → auth.users (cascade). Email and verification stay in auth.users |
|  | full_name, avatar_path | text | Name not null, ≤ 80; avatar in avatars bucket |
|  | home_time_zone | text | Not null; IANA name, checked against pg_timezone_names; editable by the user |
|  | reminders_enabled | boolean | Not null, default true |
| **capsules** | owner_id | uuid | Not null, default auth.uid(), FK → profiles; never changes (BR-01) |
|  | title | text | ≤ 80 |
|  | category, custom_label | capsule_category, text | custom_label ≤ 30, allowed only when category = other |
|  | cover_path | text | In capsule-covers |
|  | opening_date | date | Chosen by owner; nullable in draft |
|  | unlock_at, capsule_time_zone | timestamptz, text | Set at seal (§7.5) |
|  | status | capsule_status | Not null, default draft |
|  | sealed_at | timestamptz | Null until sealed |
| **capsule_recipients** | capsule_id | uuid | PK, FK → capsules (cascade); 1 : 1 |
|  | recipient_name, recipient_email | text | Not null; name ≤ 80; email trimmed, lower-case |
|  | recipient_user_id, linked_at | uuid, timestamptz | FK → profiles; both null until linked |
|  | is_self, first_opened_at | boolean, timestamptz | Self-addressed flag; first view after unlock |
| **messages** | capsule_id, author_id | uuid | Not null; FK → capsules (cascade), profiles |
|  | body, ai_assisted | text, boolean | Body not null, ≤ 10,000; ai_assisted default false |
| **photos** | capsule_id, uploader_id | uuid | Not null; FK → capsules (cascade), profiles |
|  | storage_path | text | Not null, unique |
|  | mime_type, size_bytes | text, integer | JPEG/PNG/WebP; ≤ 10,485,760 bytes |
|  | caption, description | text | Nullable; caption ≤ 150, description ≤ 500 |
| **ai_usage** | id, user_id, tone | bigint, uuid, message_tone | Identity PK. **Never store description or generated text** |
|  | status | ai_usage_status | Not null, default reserved |
| **notifications** | user_id, capsule_id | uuid | Not null; FK, both cascade |
|  | type, read_at | notification_type, timestamptz | Unique (user_id, capsule_id, type); null read_at = unread. **No capsule content** |

- **Seal check constraint:** status = 'draft' OR title, category, cover, opening date, unlock_at, capsule_time_zone and sealed_at are all set, and custom_label is set when category = other.

- **Indexes:** capsules(owner_id), capsules(status, unlock_at), capsule_recipients(recipient_user_id), capsule_recipients(recipient_email), notifications(user_id, read_at), notifications(capsule_id, type), ai_usage(user_id, created_at).

- The Requirement PRD allows many messages per capsule and the schema keeps that; the MVP editor writes exactly one.

## 6. Authentication and Access Control

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

### 6.1 Authentication (FR-01, NFR-01)

| **Requirement** | **Implement as** |
|----|----|
| **Sign up with name, email, password** | auth.signUp with full_name in metadata; handle_new_user creates the profile with the browser's time zone as home_time_zone |
| **Verify email before login** | Turn on Auth "Confirm email"; unverified users get no session |
| **Password ≥ 8 chars, a letter and a number** | Auth password policy + the same check in the form |
| **Reset link valid 1 hour** | resetPasswordForEmail → /reset-password; link expiry 3600 s |
| **Update name, photo, password, reminders, Home Time Zone** | Update own profiles row; auth.updateUser({password}) |

- Let supabase_flutter manage JWT access and refresh tokens. Restrict Auth redirect URLs to the app's domains.

- Do not allow email changes in the MVP – recipient matching depends on a stable email.

- **Home Time Zone prompt (D-04):** on app start, if the browser's IANA zone differs from home_time_zone, show a dismissible prompt: "Your device is in {zone}. Update your time zone?" Changing it affects only capsules sealed afterwards.

### 6.2 Recipient linking (BR-06, D-02)

1.  When an account is verified, and when a capsule is sealed, set recipient_user_id and linked_at on every recipient row of a non-draft capsule whose email **exactly** matches a verified account.

2.  For each newly linked row, create one unread **Catch-up Notification** (created_at = link time): type **unlocked** if now() ≥ unlock_at, otherwise **sealed**. Skip it when is_self (D-03). Missed reminders are never created.

3.  RLS checks recipient_user_id = auth.uid() on every request.

### 6.3 RLS helpers, privileges and access matrix

- is_capsule_member(c) – caller is the owner, or the linked recipient of a non-draft capsule.

- can_read_content(c) – (owner AND draft) OR (member AND not draft AND now() \>= unlock_at).

- **Column privileges (ADR-0003):** the authenticated role may insert and update only title, category, custom_label, cover_path and opening_date on capsules, and only recipient_name, recipient_email and is_self on capsule_recipients. owner_id, status, unlock_at, capsule_time_zone, sealed_at, recipient_user_id, linked_at and first_opened_at are written only by security definer functions and triggers.

| **Table / bucket** | **Read** | **Create / update** | **Delete** |
|----|----|----|----|
| **profiles** | Own row; capsule members see the other party's name | Own row | – |
| **capsules, capsule_recipients** | is_capsule_member (metadata only) | Owner, draft only, permitted columns only | Owner, draft only (RLS); else delete-capsule |
| **messages, photos** | can_read_content | Owner, draft only | Owner, draft only |
| **ai_usage** | Own rows | reserve/finish functions only (service role) | – |
| **notifications** | Own rows | RPC, triggers and jobs only | Cascade |
| **capsule-photos** | can_read_content | Owner, draft only | Owner, draft only; delete-capsule; cleanup job |
| **capsule-covers** | is_capsule_member | Owner, draft only | Owner, draft only; delete-capsule; cleanup job |
| **avatars** | Users sharing a capsule with the profile | Own folder | Own folder; cleanup job |

No policy grants the anon role anything. There is no public listing or search. Recipients have no write access.

### 6.4 Capsule lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: owner creates capsule
    Draft --> Draft: owner edits
    Draft --> [*]: owner deletes draft (RLS) - files removed by daily cleanup
    Draft --> Sealed: rpc seal_capsule
    state Sealed {
        [*] --> Locked
        Locked --> Unlocked: Unlock Moment passes - computed, nothing is written
    }
    Sealed --> [*]: delete-capsule with confirm_permanent
```

Figure 3. Capsule lifecycle (stored status: Draft or Sealed; Locked/Unlocked is derived from time)

| **State** | **Metadata visible to** | **Content visible to** | **Editable** |
|----|----|----|----|
| **Draft** | Owner | Owner | Yes, by owner |
| **Sealed, before the Unlock Moment** | Owner + linked recipient | **Nobody, owner included** | No |
| **Sealed, Unlock Moment passed (Unlocked)** | Owner + linked recipient | Owner + linked recipient (read-only) | No |

capsules_immutable rejects any update of a row whose current status is not draft. seal_capsule changes a draft (allowed) and is the only writer of the protected columns. Deletion is not guarded by the trigger: RLS limits owners to deleting drafts, and delete-capsule uses the service role (ADR-0003).

## 7. Module Implementation

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

The build order comes from the implementation tickets, not from this table.

| **Module** | **Requirement** | **Key backend pieces** |
|----|----|----|
| **M-01 Auth and Profile** | FR-01 | profiles, handle_new_user, avatars, Home Time Zone |
| **M-02 Capsule Creation** | FR-02, BR-01, BR-02 | seal_capsule, column privileges, capsules_immutable, delete-capsule |
| **M-03 AI Messages** | FR-03, BR-04, BR-07 | generate-message, ai_usage, reserve/finish functions |
| **M-04 Photos** | FR-04, BR-03 | Buckets, photos_limit, cleanup-orphan-files |
| **M-05 Scheduling and Unlock** | FR-05, BR-05 | can_read_content, server_time, notify-unlocked-capsules |
| **M-06 Notifications** | FR-06 | notifications, recipient linking, create-reminders |
| **M-07 Timeline** | FR-07 | capsule_timeline view |

### 7.1 M-01 Auth and Profile

1.  Sign up → show a "check your email" screen. Logging in before verification shows a clear error.

2.  On verification, run recipient linking (§6.2).

3.  Profile photo goes to avatars with the same type and size rules as capsule photos. The reminder toggle writes reminders_enabled.

4.  Profile Settings shows the Home Time Zone as a searchable IANA zone picker, plus the mismatch prompt in §6.1.

### 7.2 M-02 Capsule Creation and Sealing

**Drafts:** insert capsules (draft), capsule_recipients and messages. Owners may edit or delete freely while draft. Recipient *Myself* fills the owner's name and email and sets is_self; *Someone else* takes a name and email, and the form rejects the owner's own email with "That's your own email. Choose 'Myself' instead." (D-21). Category is one of the four values; choosing Other shows a required Custom Label field (D-05). Photos are optional for sealing.

**Seal confirmation:** the dialog asks for final confirmation. When the recipient is not the owner, it also says: "TimeCapsule won't contact {email}. Make sure they know." (D-01).

**Seal:** after the confirmation dialog, call rpc/seal_capsule. In one transaction, with the row locked, it must:

1.  Check the caller is the owner and the status is draft → else CAPSULE_NOT_FOUND / NOT_DRAFT.

2.  Check title, message, category (and Custom Label when Other), cover, recipient and opening date are present → else MISSING_FIELDS (list). Check a non-self recipient email differs from the owner's email → else RECIPIENT_IS_OWNER.

3.  Validate the opening date (§7.5) → else INVALID_OPENING_DATE. Compute unlock_at.

4.  Set status = 'sealed', sealed_at, capsule_time_zone (copied from home_time_zone).

5.  Link the recipient (§6.2). For a self-addressed capsule set recipient_user_id to the owner and create no sealed notification (D-03). Return { status: "sealed", unlock_at }.

**Invite Message (D-01, D-22):** after a successful seal of a capsule addressed to someone else, show a "Let {name} know" panel with copyable text and a generic link to the app's sign-up page. The text may include the recipient's name and the addressed email (needed to sign up), but never the title, message, photos or opening date. The Owner can open the same panel again at any time from Capsule Details. No email is sent by the system.

**Delete (BR-02):** drafts are deleted through REST (RLS: owner, draft only); their stored files are removed by the daily cleanup job (§7.4). Sealed capsules go through delete-capsule, which:

1.  Returns 403 if the caller is not the owner.

2.  Returns 400 CONFIRMATION_REQUIRED unless confirm_permanent: true (the UI shows a second confirmation).

3.  Deletes the Storage objects, then the row. Child rows cascade, so the recipient loses access.

### 7.3 M-03 AI Messages

```mermaid
sequenceDiagram
    participant C as AI Message Assistant
    participant F as Edge Function generate-message
    participant D as PostgreSQL (ai_usage)
    participant O as OpenAI API
    C->>F: POST description, tone, recipient?, occasion? + JWT
    F->>F: Validate input and lengths (400 VALIDATION)
    F->>D: reserve_ai_generation(user, tone) as service role
    alt Daily AI Allowance used up
        D-->>F: AI_LIMIT_REACHED
        F-->>C: 429 AI_LIMIT_REACHED
    else Slot reserved
        D-->>F: reservation id
        F->>O: Server-side prompt + user inputs (20 s timeout)
        alt OpenAI returns text
            F->>D: finish_ai_generation(id, used)
            F-->>C: text, remaining_today
        else Error or timeout
            F->>D: finish_ai_generation(id, released)
            F-->>C: 502 / 504 AI_UNAVAILABLE (not counted)
        end
    end
```

Figure 4. M-03 AI Messages

| **Item** | **Rule** |
|----|----|
| **Inputs** | description (required, ≤ 1,000), tone (enum), recipient (optional, ≤ 100), occasion (optional, ≤ 100) |
| **Sent to OpenAI** | Only these inputs, with a server-side system prompt asking for a plain-text personal message in the chosen tone |
| **Model** | A small, fast model tier, set by the OPENAI_MODEL environment variable (exact name: §13) |
| **Daily AI Allowance** | 20 successful Generations per user per calendar day in the user's Home Time Zone (D-07, D-08) |
| **Reservation** | reserve_ai_generation takes a per-user transaction lock, counts today's rows with status used, plus reserved rows younger than 60 s, returns AI_LIMIT_REACHED at 20, else inserts a reserved row. finish_ai_generation sets it to used or released. Both are executable only by the service role, so a client cannot release a used slot |
| **Timeout** | Abort at 20 s → 504 (target: 95% under 15 s, NFR-03) |
| **Output** | Return to the client only. **Never write to messages** |
| **Logging** | User id, tone, latency, status only |

**Client:** show the result as a preview. *Regenerate* sends a new request. *Use this message* copies the text into the editor; saving sets ai_assisted = true. If the limit is reached or AI fails, keep manual writing available. remaining_today and the "resets at midnight" message use the Home Time Zone.

### 7.4 M-04 Photos

| **Bucket**         | **Path**                      | **Read rule**           |
|--------------------|-------------------------------|-------------------------|
| **capsule-photos** | {capsule_id}/{photo_id}.{ext} | can_read_content        |
| **capsule-covers** | {capsule_id}/cover.{ext}      | is_capsule_member       |
| **avatars**        | {user_id}/avatar.{ext}        | Users sharing a capsule |

All buckets are private, allow only JPEG/PNG/WebP, and limit files to 10 MB. Storage policies read the id from the first path segment.

**Upload (draft only):**

1.  On the client, check each file's type, size, and remaining slots (30 − current photos).

2.  List rejected files with the reason – "Not JPG, PNG or WebP", "Larger than 10 MB", "Limit of 30 photos reached". Continue with valid files.

3.  Upload each valid file to Storage, then insert its photos row. Run up to 3 uploads in parallel, each with progress.

4.  If the row insert fails, delete the uploaded object (fast path; the daily cleanup is the safety net).

5.  The server re-checks every rule: bucket limits, check constraints, photos_limit, draft-only policies.

**Orphan cleanup (D-16):** cleanup-orphan-files runs daily. It deletes any object in the three buckets that has no matching photos.storage_path, capsules.cover_path or profiles.avatar_path and is more than 24 hours old. This covers failed inserts, deleted drafts, replaced covers and avatars, and removed photos.

**Viewing (BR-03):** request signed URLs in one batch per gallery with expiresIn: 3600; never store them. Storage RLS refuses to sign sealed photos. Lazy-load images on scroll.

### 7.5 M-05 Scheduling and Unlock

- **Unlock Moment:** unlock_at = (opening_date + coalesce(opening_time, '00:00'))::timestamp AT TIME ZONE capsule_time_zone (the chosen local time, midnight when none; ADR-0017). Any future moment up to 10 years ahead. Example: 1 March 2027, Asia/Dhaka → 2027-02-28 18:00 UTC. seal_capsule copies home_time_zone into capsule_time_zone so later Home Time Zone changes cannot move it (D-04). If DST skips midnight, Postgres uses the first valid local time.

- **Valid opening date:** opening_date BETWEEN today + 1 AND today + interval '10 years', where today is the server date in the owner's Home Time Zone. Enforce in the date picker and in seal_capsule; drafts may hold any date or none.

- **Access:** opens as soon as now() \>= unlock_at through RLS – it never waits for a job (ADR-0002).

- **Job notify-unlocked-capsules (every minute):** for sealed capsules with unlock_at \<= now() that lack an unlocked notification, insert one for the owner and one for the linked recipient (one row when is_self) with ON CONFLICT DO NOTHING. It writes nothing to capsules. If it stalls, only notifications are late.

- **Countdown:** on load call rpc/server_time, keep offset = serverNow − deviceNow, display unlock_at − (deviceNow + offset) every second. At zero, reload and let the server decide. Show dates in the viewer's local time with the zone name.

- On first view after unlock, call rpc/mark_capsule_opened.

### 7.6 M-06 Notifications

| **Type** | **Created when** | **For** | **Created by** |
|----|----|----|----|
| **sealed** | Capsule is sealed, or a Pending Recipient is linked before the Unlock Moment | Linked recipient; never for a self-addressed capsule | seal_capsule, recipient linking |
| **reminder_7d** | now() \>= unlock_at − 7 days | Owner and linked recipient with reminders on | create-reminders |
| **reminder_1d** | now() \>= unlock_at − 1 day | Owner and linked recipient with reminders on | create-reminders |
| **unlocked** | Unlock Moment passes, or a Pending Recipient is linked after it | Owner and linked recipient | notify-unlocked-capsules, recipient linking |

- create-reminders runs every 15 minutes with ON CONFLICT DO NOTHING. For each person, skip a reminder whose time had already passed when they gained access: sealed_at for the owner, linked_at for the recipient (D-02).

- Check reminders_enabled only for reminders. Always create sealed and unlocked.

- Catch-up Notifications are created unread (D-23).

- **UI:** bell with unread count (HEAD … read_at=is.null, Prefer: count=exact); list newest first showing only type, capsule title and opening date. Tap → mark_notification_read and open the capsule. Load when the app opens and when the Timeline or Notifications screen opens.

### 7.7 M-07 Timeline

- Read from view capsule_timeline (security invoker, so RLS applies): capsules the user owns plus non-draft capsules they receive, with role (created / received) and display_status.

- display_status (computed, ADR-0002) = draft · **unlocked** (sealed and now() ≥ unlock_at) · **upcoming** (sealed and unlock_at − now() ≤ 30 days) · sealed.

- **Sort options (D-17):** *Opening soonest* (default) – opening_date ascending, capsules with no opening date last, ties by created_at descending, then id. *Recently created* – created_at descending, then id.

- Filter by display_status, category (four values; Custom Labels filter under Other) and role. 20 cards per page, infinite scroll. Cards show the Custom Label in place of "Other".

- Save list/grid and sort choice in browser storage (shared_preferences).

## 8. Service Contracts

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

The client uses supabase_flutter for Auth, table and view access under RLS, Storage uploads and batch signed URLs, RPCs and Edge Functions. All calls use HTTPS with the user's JWT, except health. Errors return { "error": { "code", "message" } }. Edge Function CORS allows only the app's domains.

| **Service** | **Request** | **Success** | **Errors** |
|----|----|----|----|
| **rpc/seal_capsule** | { p_capsule_id } | { status, unlock_at } | CAPSULE_NOT_FOUND, NOT_DRAFT, MISSING_FIELDS, RECIPIENT_IS_OWNER, INVALID_OPENING_DATE |
| **rpc/mark_capsule_opened** | { p_capsule_id } | 204 | CAPSULE_NOT_FOUND |
| **rpc/mark_notification_read** | { p_notification_id } | 204 | NOT_FOUND |
| **rpc/server_time** | – | { now } | – |
| **functions/generate-message** | { description, tone, recipient?, occasion? } | { text, remaining_today } | 400 VALIDATION, 429 AI_LIMIT_REACHED, 502/504 AI_UNAVAILABLE |
| **functions/delete-capsule** | { capsule_id, confirm_permanent } | 204 | 403; 400 CONFIRMATION_REQUIRED |
| **functions/health** | – (no JWT) | 200 { status: "ok" } | 503 { status: "stale", jobs: [names] } |
| **view capsule_timeline** | filters, sort, limit/offset | Capsule cards | – |
| **notifications** | select with capsules(title, opening_date) | Notification list | – |

## 9. Security, Validation and Errors

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

**Security (NFR-01, NFR-02):** HTTPS with HSTS and a Content Security Policy allowing only the app and Supabase domains, set in the Cloudflare Pages `_headers` file kept in the repository; RLS deny-by-default on every table and bucket; column privileges on protected columns; client gets only URL and anon key via --dart-define; security definer functions set search_path and check auth.uid(); hidden capsules return empty or 404 without revealing they exist; Supabase Auth rate limits plus the Daily AI Allowance; never log capsule content.

### 9.1 Observability (D-15)

- **Sentry** (free tier) for the Flutter web app and Edge Functions. A before-send hook strips request bodies, form values and any user text. A test sends a fake error containing message text and asserts it was removed.

- **health** Edge Function, no JWT: returns 503 if, according to cron.job_run_details, notify-unlocked-capsules has not succeeded in the last 5 minutes, create-reminders in the last 30 minutes, or cleanup-orphan-files in the last 26 hours. Returns no data beyond job names. A free uptime monitor polls it every 5 minutes and emails the team.

### 9.2 Validation

| **Field** | **Rule** | **Client** | **Server** |
|----|----|----|----|
| **Password** | ≥ 8 chars, a letter and a number | Form | Auth policy |
| **Full name** | Required, ≤ 80 | Form + counter | Check constraint |
| **Capsule title** | ≤ 80 | Form + counter | Check constraint |
| **Category / Custom Label** | One of four; Custom Label required for Other, ≤ 30 | Form | Enum, check constraint, seal_capsule |
| **Message** | ≤ 10,000 | Editor + counter | Check constraint |
| **Recipient name** | ≤ 80 | Form + counter | Check constraint |
| **Recipient email** | Valid format, lower-case, not the owner's own email for "Someone else" | Form | Check constraint, normalising trigger, seal_capsule |
| **Capsule fields** | All present at seal | Seal button state | seal_capsule |
| **Opening date** | 1 day – 10 years ahead in the Home Time Zone | Date picker | seal_capsule |
| **Photos** | JPG/PNG/WebP, ≤ 10 MB, ≤ 30; caption ≤ 150, description ≤ 500 | File picker + counters | Bucket limits, checks, trigger |
| **AI input** | Description required ≤ 1,000; recipient and occasion ≤ 100; tone required | Form + counters | generate-message |

A character counter appears once a field reaches 80% of its limit.

| **Situation** | **Code** | **User sees** |
|----|----|----|
| **Validation failure** | 400 / RPC error | Inline message next to the field |
| **Own email as recipient** | RECIPIENT_IS_OWNER | "That's your own email. Choose 'Myself' instead." |
| **Session expired** | 401 | Silent refresh, else back to Log in |
| **No access or not found** | Empty / 404 | "Capsule not found" |
| **File rejected** | 400 / 413 / 415 | Reason per file; others continue |
| **AI limit reached** | 429 | "Daily AI limit reached – it resets at midnight. You can still write your message yourself" |
| **AI error or timeout** | 502 / 504 | "AI is unavailable right now" + manual writing |
| **Offline** | – | Retry banner; unsaved draft text kept |

## 10. Performance and Responsiveness

| **Target** | **How** |
|----|----|
| **Every screen interactive \< 3 s on 20 Mbps, including the first cold visit (NFR-03, D-13)** | Release build; defer editor and AI modules; Cloudflare CDN with long-lived caching of hashed assets; paginate timeline; select only needed columns; use §5 indexes. Measured by the load test in §11 from the first ticket onward |
| **95% of AI requests \< 15 s (NFR-03)** | Small, fast model; short prompt; 20 s timeout; log latency and review p95 |
| **Galleries** | Lazy-load images; one batch of signed URLs |
| **360–1920 px, latest two versions of Chrome, Safari, Edge, Firefox (NFR-04)** | One breakpoints file: \< 600 px one column (list default); 600–1023 px two-column grid; ≥ 1024 px 3–4 columns, 1280 px max width. No fixed widths |

## 11. Testing and Deployment

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

**Accessibility:** call SemanticsBinding.instance.ensureSemantics() at start-up and add Semantics labels to key widgets so Playwright can select by role and name.

| **Module** | **Playwright scenarios** |
|----|----|
| **Platform** | Cold load of the staging build at throttled 20 Mbps is interactive within 3 s (first ticket; permanent) |
| **M-01** | Sign up, blocked until verified, log in; weak password rejected; reset flow; profile update; Home Time Zone change and mismatch prompt |
| **M-02** | Draft create/edit/delete; seal blocked with missing fields; Other requires Custom Label; own email under "Someone else" rejected; seal with confirmation and warning; Invite Message panel after seal and again from Capsule Details; sealed capsule not editable |
| **M-03** | Generate, edit, regenerate, use; 21st successful request blocked; parallel requests cannot exceed 20; failures not counted; AI failure falls back to manual |
| **M-04** | Mixed valid/invalid upload; 31st photo rejected; captions saved; gallery after unlock |
| **M-05** | Out-of-range date rejected; countdown shown; moving page.clock forward does not unlock |
| **M-06** | Sealed, reminder, unlock notifications with unread count; no sealed notification for a self-addressed capsule; reminders off → none; Pending Recipient signing up gets exactly one unread Catch-up Notification per capsule |
| **M-07** | Created and received capsules shown; filters incl. Custom Labels under Other; both sorts with undated drafts last; list/grid and sort kept after reload |

- **Email flows (D-14):** run the verification and reset flows locally against the Supabase CLI mail catcher (Mailpit), reading links through its API. On staging, test setup creates already-verified users through the Admin API; one staging smoke test checks that unverified login is refused. Before each release, a manual checklist item signs up on staging with a real inbox and confirms both emails arrive and their links work.

- **Also test:** RLS and column privileges with pgTAP (supabase test db) for owner, recipient, other user and anonymous, before and after unlock – including "owner cannot update status, unlock_at or owner_id directly" and "owner cannot delete a sealed capsule"; reserve/finish functions under concurrency; Edge Functions with mocked OpenAI; the Sentry scrubbing test (§9.1); the health function returning 503 when a job is stale.

- **Test-only time helper:** a SQL helper moves unlock_at into the past and runs the jobs. It runs as a privileged role that bypasses capsules_immutable, lives outside the migrations folder, and is installed only in local and staging databases – never in production.

- **Environments:** local (Supabase CLI + flutter run -d chrome), staging and production as separate Supabase projects and separate Cloudflare Pages projects.

- **Release:** supabase db push (schema, privileges, pg_cron), supabase functions deploy, flutter build web --release, deploy to Cloudflare Pages. Keep Auth settings, bucket limits and `_headers` in the repository.

- **Pipeline (GitHub Actions, D-19):** analyse + unit tests + pgTAP → staging deploy → Playwright → manual approval (GitHub Environment "production" with a required reviewer) → production. Staging and production secrets live in separate GitHub Environments.

## 12. Business Rule Enforcement

> **v2.0:** Supabase mechanisms named in this section are replaced as listed in §0. The rules themselves are unchanged.

| **Rule** | **Enforced by** |
|----|----|
| **BR-01 Single owner** | owner_id defaulted to auth.uid() and not writable by the client role (column privileges) |
| **BR-02 Owner-only changes, confirmed delete** | Owner-only RLS; seal_capsule owner check; RLS allows deleting drafts only; delete-capsule with confirm_permanent; cascade removes recipient access |
| **BR-03 Private, 1-hour photo links** | No anon policies, no listing; signed URLs expiresIn: 3600 |
| **BR-04 No content in notifications or OpenAI** | Notifications store no content; Invite Message holds no content; generate-message sends only assistant inputs; content-free logs; Sentry scrubbing with a test |
| **BR-05 Server-time unlock, date fixed** | can_read_content with now() (owner too); Unlocked derived from time (ADR-0002); column privileges + capsules_immutable freeze the date (ADR-0003) |
| **BR-06 Exact-email recipient access** | Exact-match linking to verified accounts; RLS recipient_user_id = auth.uid() |
| **BR-07 AI is a suggestion, 20/day** | Function never writes messages; race-free reserve/finish allowance returns 429 |

## 13. Open Items

| **Item** | **Owner** | **Needed before** |
|----|----|----|
| Confirm the strict reading of NFR-03 with the PRD approver | Product | Release |
| Exact OpenAI model name and pricing for the small, fast tier (verify with `/research`) | Tech lead | M-03 implementation |
| Choice of free uptime monitor | Tech lead | Production setup |

## 14. Visual Design System – Soft Rose & Ivory

> **Superseded (30 Nov 2026, [ADR-0014](adr/0014-rose-and-midnight-replaces-soft-rose-and-ivory.md)):** the visual source of truth is now [`docs/design/redesign-design-system.md`](design/redesign-design-system.md) ("Rose & Midnight"). This section is kept for history. The app's theme and its tests still follow it until the redesign tickets are built.

**Direction (approved):** premium, minimal, elegant and emotionally warm. Warm ivory backgrounds, dusty rose for primary actions and selection, deep plum for headings and important text, blush pink for subtle surfaces, muted peach used sparingly for decoration. Rounded cards, subtle shadows, generous whitespace, clean typography. No heavy gradients, decorative clutter or playful styling. **Light mode only** for the MVP (D-27); every value below is a token so a dark theme can be added later without touching components.

All tokens live in one theme file and are the only place colours, sizes and fonts are defined. Widgets never use raw hex values or literal sizes.

### 14.1 Colour tokens

**Approved palette**

| **Token** | **Name** | **Hex** | **Use** |
|----|----|----|----|
| primary | Dusty Rose | #D98FA5 | Primary buttons, selected chips and tabs, highlights, Unlocked badge |
| secondary | Blush Pink | #F8E9ED | Subtle backgrounds, secondary buttons, cover placeholders, Draft badge |
| background | Warm Ivory | #FFF9F6 | App background on every screen |
| text | Deep Plum | #493044 | Headings, body text, important text; label colour on primary (onPrimary) |
| accent | Muted Peach | #E8C7B9 | Sparse decorative accents; Upcoming badge background |
| surface | White | #FFFFFF | Cards, dialogs, inputs, sheets |

**Supporting tokens (derived; required for accessibility and states)**

| **Token** | **Hex** | **Use** | **Contrast** |
|----|----|----|----|
| onPrimary | #493044 | Text and icons on primary (D-24) | 4.7 : 1 on #D98FA5 |
| primaryHover | #DC98AC | Hover and pressed state of primary fills | 5.1 : 1 with onPrimary |
| primaryStrong | #9A4A63 | Links, icons, focus ring, selected outlines, active nav indicator | 5.7 : 1 on background |
| textSecondary | #7A5F72 | Metadata, dates, helper text, placeholders | 5.4 : 1 on background |
| borderInput | #9C7C8B | Outlines of inputs, checkboxes, radio buttons | 3.6 : 1 on background |
| divider | #E7D3DA | Decorative dividers and card hairlines only | Decorative |
| error / onErrorContainer / errorContainer | #B3261E / #8C1D18 / #FBE4E2 | Validation messages, destructive actions, error banners | 6.3 : 1; 7.5 : 1 |
| success / onSuccessContainer / successContainer | #2E7D5B / #1E5E43 / #E1F1E8 | Saved, uploaded and sealed confirmations | 4.8 : 1; 6.6 : 1 |
| warning / onWarningContainer / warningContainer | #8A5A00 / #6B4500 / #FBEBD0 | AI limit, offline and time-zone prompts | 5.7 : 1; 7.2 : 1 |
| disabled | text at 38% opacity; disabled fills secondary | Disabled controls (exempt from WCAG contrast) | – |
| scrim | text at 40% opacity | Behind dialogs and sheets | – |

**Colour rules**

- White text on Dusty Rose is **not allowed** (2.5 : 1 fails WCAG AA). Primary buttons use Deep Plum labels.
- Dusty Rose is never used for text, icons, focus rings or input borders on ivory or white (2.4 : 1). Use primaryStrong instead.
- Muted Peach and Blush Pink never carry meaning on their own (1.5 : 1 and 1.1 : 1 on ivory). Blush surfaces that must be distinguishable get a divider border.
- Every text and control pairing must meet WCAG 2.1 AA: 4.5 : 1 for normal text, 3 : 1 for large text, icons and control boundaries. An automated test asserts every pairing used in the theme file.
- Status is never conveyed by colour alone: every badge has an icon and a text label.

### 14.2 Status badges

| **Status** | **Background** | **Text / icon** | **Icon** | **Contrast** |
|----|----|----|----|----|
| Draft | secondary #F8E9ED + divider border | text #493044 | edit | 10.0 : 1 |
| Sealed | text #493044 | surface #FFFFFF | lock | 11.7 : 1 |
| Upcoming | accent #E8C7B9 | text #493044 | hourglass | 7.4 : 1 |
| Unlocked | primary #D98FA5 | text #493044 | lock_open | 4.7 : 1 |

Badges use labelSmall text, fully rounded corners, 2 × 10 px padding.

### 14.3 Typography

Two families, **bundled as app assets** (Latin subsets only), never fetched at runtime – this protects the 3-second cold-load budget (D-13). The google_fonts runtime fetch is disabled.

- **Lora** (serif) – headings, capsule titles and the unlocked message text. Weights 400 and 500.
- **Inter** (sans-serif) – all interface text: body, labels, buttons, inputs, metadata. Weights 400, 500 and 600.

| **Material 3 style** | **Family** | **Size / line height** | **Weight** | **Used for** |
|----|----|----|----|----|
| displaySmall | Lora | 36 / 44 | 500 | Landing hero |
| headlineMedium | Lora | 28 / 36 | 500 | Screen titles |
| titleLarge | Lora | 22 / 28 | 500 | Capsule title on Capsule Details, dialog titles |
| titleMedium | Lora | 18 / 24 | 500 | Capsule card titles |
| bodyLarge | Inter | 16 / 24 | 400 | Body text, inputs, editor |
| bodyMedium | Inter | 14 / 20 | 400 | Secondary body text, notifications |
| labelLarge | Inter | 14 / 20 | 600 | Buttons |
| labelMedium | Inter | 12 / 16 | 500 | Form labels, metadata |
| labelSmall | Inter | 12 / 16 | 500 | Badges, character counters |
| Unlocked message (custom) | Lora | 18 / 30 | 400 | Reading the Message on Capsule Details – Unlocked |

Headings use text (Deep Plum); metadata uses textSecondary. Text respects the browser's text scaling up to 200% without clipping.

**Language (D-26):** the MVP supports English only. No non-Latin fallback fonts are bundled and the Content Security Policy does not allow runtime font downloads, so text in other scripts (for example Bangla) may not render correctly. Adding a language later means bundling its font and re-checking the load budget.

### 14.4 Spacing, shape, elevation and layout

| **Category** | **Tokens** |
|----|----|
| **Spacing (4-pt grid)** | xs 4 · sm 8 · md 12 · lg 16 · xl 24 · 2xl 32 · 3xl 48 · 4xl 64. Screen padding 16 (< 600 px), 24 (600–1023 px), 32 (≥ 1024 px). Card padding 16; gap between cards 16 (24 on desktop) |
| **Corner radius** | Cards and images 16 · buttons, inputs and snackbars 12 · dialogs and bottom sheets 24 · badges and chips fully rounded |
| **Elevation** | Card: 0 1 2 rgba(73,48,68,0.06) + 0 4 12 rgba(73,48,68,0.06). Raised (dialogs, menus, card hover): 0 2 4 rgba(73,48,68,0.08) + 0 12 32 rgba(73,48,68,0.10). No other shadows; Material 3 surface tint is turned off |
| **Layout** | Breakpoints as in §10. Max content width 1280 px; reading width for the Message 680 px |
| **Touch targets** | At least 48 × 48 px for every interactive element |
| **Cover images** | 16 : 9, centre-cropped, 16 px radius; placeholder is secondary with a primaryStrong image icon |

### 14.5 Components

| **Component** | **Specification** |
|----|----|
| **Primary button** | primary fill, onPrimary label (labelLarge), radius 12, height 48, horizontal padding 24. Hover and pressed: primaryHover #DC98AC (primary lightened 8%; 5.1 : 1 with onPrimary). Darkening is not allowed – it drops the label to 4.0 : 1. At most one primary button per screen |
| **Secondary button** | secondary fill, text label, radius 12, height 48 |
| **Text button / link** | primaryStrong label, underline on hover and focus |
| **Destructive button** | error fill, surface label; used only in delete confirmations |
| **Text input** | surface fill, borderInput 1 px outline, radius 12, height 48; focused: primaryStrong 2 px; error: error 2 px plus an error message below |
| **CapsuleCard** | surface, radius 16, card elevation; 16 : 9 cover, StatusBadge, title (titleMedium), category or Custom Label and Opening Date (labelMedium, textSecondary), Countdown |
| **Countdown** | bodyMedium in text colour with a clock icon; on Upcoming cards it sits next to the Upcoming badge; never conveyed by colour alone |
| **ConfirmDialog** | surface, radius 24, raised elevation, scrim behind; titleLarge heading; destructive confirmations use the destructive button |
| **CharacterCounter** | labelSmall, textSecondary; switches to error colour at the limit |
| **Notification bell badge** | primary fill with onPrimary count |
| **Focus indicator** | 2 px primaryStrong outline with 2 px offset on every focusable element (keyboard focus only) |
| **Snackbar** | text (Deep Plum) fill with surface text, radius 12 |

### 14.6 Iconography and motion

- **Icons:** Material Symbols Rounded, 24 px (20 px inside badges and dense rows). Default colour text; interactive icons primaryStrong. Decorative icons are hidden from screen readers.
- **Motion:** 150 ms for small state changes, 250 ms for screen and dialog transitions, ease-out curves. No bouncing or looping decorative animation. When the user's system requests reduced motion, transitions are instant and the countdown updates without animation.

### 14.7 Verification

- A unit test asserts the WCAG ratio of every text, icon and border pairing defined in §14.1 and §14.2.
- Golden (screenshot) tests for StatusBadge, CapsuleCard, buttons and inputs in their default, hover, focus, disabled and error states.
- Playwright runs at 360, 768, 1280 and 1920 px (§11) also check that no layout overflows at 200% text scale on the Timeline and Capsule Details.

## Appendix A. Resolved Decisions (29 November 2026)

| **ID** | **Decision** |
|----|----|
| D-01 | Owners tell Pending Recipients themselves via a copyable Invite Message; the app never emails Recipients (ADR-0001) |
| D-02 | A Pending Recipient who signs up gets one Catch-up Notification per capsule (sealed or unlocked by current state); missed reminders are skipped |
| D-03 | No sealed notification for a self-addressed capsule |
| D-04 | Home Time Zone is editable, with a mismatch prompt; sealed capsules keep their Capsule Time Zone |
| D-05 | Categories: Personal, Celebration, Relationship, Other; Other requires a Custom Label (≤ 30) that filters under Other |
| D-06 | Text limits: title 80, message 10,000, recipient name 80, caption 150, photo description 500, AI description 1,000, AI recipient/occasion 100, full name 80; counter at 80% |
| D-07 | The Daily AI Allowance resets at midnight in the Home Time Zone |
| D-08 | 20 successful Generations per day; reserve-then-release, race-free |
| D-09 | A small, fast OpenAI model via a server setting |
| D-10 | Only draft and sealed are stored; Unlocked and Upcoming are derived; no unlocked_at column (ADR-0002) |
| D-11 | Sealed capsules are immutable via column privileges and a trigger (ADR-0003) |
| D-12 | Riverpod for state management (ADR-0004) |
| D-13 | Cold-load performance test in the first ticket; NFR-03 read strictly |
| D-14 | Email flows tested locally with Mailpit; verified test users on staging; manual real-email check before release |
| D-15 | Sentry with content scrubbing, plus a job health endpoint polled by an uptime monitor |
| D-16 | Daily cleanup of stored files with no database row, older than 24 hours |
| D-17 | Sorts: Opening soonest (default, undated drafts last) and Recently created |
| D-18 | Hosting on Cloudflare Pages |
| D-19 | CI/CD on GitHub Actions with a production approval gate |
| D-20 | Material 3 base with design tokens and shared components; UI prototype of key screens first |
| D-21 | The owner's own email is rejected under "Someone else" |
| D-22 | The Owner can reopen the Invite Message from Capsule Details at any time |
| D-23 | Catch-up Notifications are created unread |
| D-24 | Primary buttons use Deep Plum labels on Dusty Rose (4.7 : 1); white on Dusty Rose is not allowed |
| D-25 | Fonts: Lora for headings, capsule titles and the unlocked message; Inter for interface text; both bundled |
| D-26 | English only for the MVP; no non-Latin fallback fonts |
| D-27 | Light mode only for the MVP; all styling through tokens so dark mode can be added later |
| D-28 | Visual design direction "Soft Rose & Ivory" with the supporting tokens and component specifications in §14 |
