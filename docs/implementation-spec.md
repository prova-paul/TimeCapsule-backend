# TimeCapsule MVP — Implementation Spec

**Status:** approved (29 November 2026; G-6 added the same day; backend moved to NestJS the same day, see § Backend change) · **Date:** 29 November 2026 · **Scope:** Initial MVP (FR-01 – FR-07, BR-01 – BR-07, NFR-01 – NFR-04)

> **Read first. This spec says what to build. It does not say why.**
> Sources, in order of precedence:
> 1. `docs/TimeCapsule_Technical_PRD.md` **v2.0** (29 Nov 2026), including §0 (backend change) and Appendix A (D-01 – D-28)
> 2. `docs/adr/0001` – `0010` (0003 and 0005 are superseded by 0009 and 0010)
> 3. `GLOSSARY.md`: use its terms exactly, and never the *Avoid* words
> 4. `docs/TimeCapsule_PRD.md` (the Requirement PRD, v1.1), for the FR, BR and NFR IDs
>
> Source tags: `TPRD §n` = Technical PRD section · `D-nn` = Appendix A decision · `ADR-nnnn` · `FR/BR/NFR-nn` = Requirement PRD.
> The older copy in `~/Downloads/TimeCapsule_Technical_PRD.md` (26 Nov) is out of date. Do not use it.
> Open points are in [§ Unresolved decisions, gaps and conflicts](#unresolved-decisions-gaps-and-conflicts). They are not settled here.

## Scope change: localhost-only MVP (30 Nov 2026)

The MVP is built and tested on localhost only (ADR-0013). Requirements that name staging, production, Render, Cloudflare Pages, Resend or a Supabase project keep their rule but are **deferred** until hosting returns to scope; until then they apply to the local setup as noted inline. Locally: Flutter web on `localhost:8788`, NestJS on `localhost:3000`, local PostgreSQL, Mailpit, files on disk behind signed URLs, and a marked local sample text when no OpenAI key is set.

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

## Backend change (29 Nov 2026)

The backend is now a separate **NestJS** service; the Flutter app calls only its HTTP API. **Every requirement and scenario below keeps its behaviour.** Where one names a Supabase mechanism (RLS, column privileges, RPC, PostgREST, Edge Function, Storage bucket, `pg_cron`/`pg_net`/Vault, pgTAP, Supabase Auth), apply the replacement in TPRD §0. In short:

- **Access** rules run in one backend `CapsuleAccess` service with database `now()`; the `capsules_immutable` and `photos_limit` triggers and all constraints stay (ADR-0009).
- **Auth** is the backend's own (ADR-0007); **files** live in Cloudflare R2, uploaded through the API (ADR-0008); **jobs** run in the backend with a `job_runs` table for `health`.
- **Database** is local PostgreSQL for the MVP (ADR-0013). Supabase, used only as a database through the session pooler, is the planned host once hosting is in scope (ADR-0012); migrations must keep running on plain PostgreSQL.
- **Errors** use one shape and the codes in ADR-0010; see the note at the top of Decisions › Error mapping.
- **Code layout** for each side: `frontend/CLAUDE.md` and `backend/CLAUDE.md`.

## Why

TimeCapsule lets an **Owner** seal a **Message** and **Photos** into a **Capsule**. The Capsule stays hidden until its **Unlock Moment**, for the Owner too. The **Recipient** is the Owner or someone else. Every promise depends on the server. If the client clock, a scheduled job, or a modified client can open, edit or leak a **Sealed** Capsule, the product fails. So access, immutability and content privacy are specified as backend rules. Clients are never trusted to enforce them.

## What changes

- A Flutter web app on Supabase only, with no custom server (TPRD §1, §2).
- Stored capsule status is only `draft` or `sealed`. **Unlocked** and **Upcoming** are always worked out from `unlock_at` and server time (ADR-0002).
- Sealed Capsules never change. This is enforced by column privileges and a trigger (ADR-0003).
- Notifications are in-app only. TimeCapsule never contacts a Recipient. The Owner sends the **Invite Message** themselves (ADR-0001).
- The AI assistant gives suggestions only, limited to a **Daily AI Allowance** of 20 successful Generations (D-07, D-08).
- UI uses the "Soft Rose & Ivory" token system, in light mode and English only (D-24 – D-28).

## Capabilities

| Capability | Module | Requirement IDs |
|---|---|---|
| `platform-foundation` | Shared | NFR-01 – NFR-04, D-13, D-15, D-18, D-19 |
| `auth-and-profile` | M-01 | FR-01, D-04 |
| `capsule-authoring-and-sealing` | M-02 | FR-02, BR-01, BR-02, D-01, D-05, D-21, D-22 |
| `ai-message-assistant` | M-03 | FR-03, BR-04, BR-07, D-07 – D-09 |
| `capsule-photos` | M-04 | FR-04, BR-03, D-16 |
| `scheduling-and-unlock` | M-05 | FR-05, BR-05, D-10, D-11 |
| `notifications-and-recipient-linking` | M-06 | FR-06, BR-06, D-02, D-03, D-23 |
| `memory-timeline` | M-07 | FR-07, D-17 |
| `visual-design-system` | Shared | D-20, D-24 – D-28 |

## Goals / Non-goals

**Goals**

- The server decides all access, on every request.
- One source of truth for "unlocked": time.
- No capsule content in notifications, logs, error reports or OpenAI calls, except the inputs the user types into the AI assistant.

**Non-goals (MVP)**

- An Admin role (Req PRD §3.2).
- Email, push or SMS notifications. Recipient invitation emails are post-MVP only, as a change request (ADR-0001).
- Changing the account email (TPRD §6.1).
- More than one Message per Capsule in the editor. The schema allows it (TPRD §5).
- Dark mode and languages other than English (D-26, D-27).
- A custom backend server (TPRD §1).

## Test seams

**Workflow (decided 29 Nov 2026, frontend and backend alike): strict TDD, one ticket at a time.** For each small behaviour, write the test first, run it and confirm it fails for the expected reason, then write only enough code to pass it. Write only the tests the current ticket needs, never test files for later tickets, and fix every failure before the part counts as done. There is no separate testing phase. After each part, update that side's `progress.md` with what was built, the tests added and their status. Full rule: `frontend/CLAUDE.md`, `backend/CLAUDE.md`.

> Seams 1 and 2 below describe the old Supabase backend. With NestJS both become **backend integration tests through the HTTP API against a real test Postgres**, with OpenAI, email and R2 faked at their boundary (`backend/CLAUDE.md`). The time helper becomes a test-only fixture that moves `unlock_at`.

Test at the highest seam that sees the behaviour. There are three:

1. **Database seam (pgTAP):** RLS, column privileges, triggers, RPCs and jobs. Tests run as owner, linked recipient, other user and anon, before and after the Unlock Moment (TPRD §11).
2. **Edge Function seam:** `generate-message` with OpenAI mocked, plus `delete-capsule`, `cleanup-orphan-files` and `health`.
3. **Browser seam (Playwright on the web build):** every user-visible scenario below. Flutter semantics must be on (Req PRD §6.3, TPRD §11).

Below these, Riverpod controller tests use fake repositories (ADR-0004). The test-only time helper moves `unlock_at` into the past. It exists only in local and staging databases (TPRD §11).

---

## Capability: `platform-foundation`

### Requirement: Supabase-only architecture with no client secrets
<!-- source: TPRD §1, §2, §9 · NFR-01 -->
The system SHALL run as a Flutter web build served over HTTPS and SHALL use only Supabase Auth, PostgREST, Storage, Edge Functions, pg_cron and PostgreSQL as its backend. The client MUST receive only the Supabase URL and anon key, via `--dart-define`. The service-role and OpenAI keys MUST exist only in Edge Function secrets.

#### Scenario: Client bundle holds no secret
- **WHEN** the release web build is inspected
- **THEN** it contains the Supabase URL and anon key
- **AND** it contains neither the service-role key nor the OpenAI key

### Requirement: Deny by default on every table and bucket
<!-- source: TPRD §1, §6.3 · NFR-02 · BR-03 -->
The system SHALL enable RLS on every table and Storage bucket and SHALL grant only the access listed in the TPRD §6.3 access matrix. Policies MUST NOT grant the anon role anything. There MUST be no public listing, search or discovery of Capsules.

#### Scenario: Anonymous caller reads nothing
- **WHEN** an anonymous caller queries any table or bucket
- **THEN** no rows and no objects are returned

#### Scenario: Hidden capsule does not reveal it exists
- **WHEN** a signed-in user who is not a member asks for a Capsule by id
- **THEN** the response is empty or 404
- **AND** the UI shows "Capsule not found"

#### Scenario: Same answer on every path
- **WHEN** a non-member opens a Capsule URL, calls `delete-capsule` on it, or calls `seal_capsule` on it
- **THEN** each shows "Capsule not found", exactly as for an id that does not exist

### Requirement: Security headers and CORS
<!-- source: TPRD §9 · D-18 · NFR-01 -->
The system SHALL serve the web build from Cloudflare Pages with HSTS and a Content Security Policy. The policy MUST allow only the app and Supabase domains, MUST NOT allow runtime font downloads, and MUST be kept in the repository's `_headers` file. Edge Function CORS MUST allow only the app's domains.

#### Scenario: Foreign origin is refused
- **WHEN** a page on another origin calls an Edge Function
- **THEN** the browser blocks the call under CORS

### Requirement: Content never leaves through logs or error reports
<!-- source: TPRD §9, §9.1 · BR-04 · D-15 -->
The system SHALL report errors from the web app and Edge Functions to Sentry through a before-send hook. The hook MUST strip request bodies, form values and any user text. Logs MUST NOT contain capsule content.

#### Scenario: Scrubbing test
- **WHEN** a fake error that contains Message text is sent through the Sentry hook
- **THEN** the captured event does not contain that text

### Requirement: Security-definer functions are hardened
<!-- source: TPRD §9 · ADR-0003 -->
Every security-definer function SHALL set its `search_path` and SHALL check `auth.uid()` before acting on behalf of a user.

#### Scenario: Unauthenticated call
- **WHEN** a security-definer RPC such as `seal_capsule` runs with no `auth.uid()`
- **THEN** it changes no row

### Requirement: Edge Function authentication
<!-- source: TPRD §4, §8 -->
`generate-message` and `delete-capsule` SHALL require the caller's user JWT. `health` SHALL require none. `cleanup-orphan-files` SHALL be called only by the daily `pg_cron` job through `pg_net` with a secret from Vault, and MUST reject any call without that secret.

#### Scenario: Cleanup called by a user
- **WHEN** a signed-in user calls `cleanup-orphan-files` without the Vault secret
- **THEN** the call is rejected and nothing is deleted

#### Scenario: AI call without session
- **WHEN** `generate-message` is called with no JWT
- **THEN** it is rejected before any OpenAI call

### Requirement: Auth rate limits
<!-- source: TPRD §9, §11 -->
Supabase Auth rate limits SHALL be enabled in every environment. Auth settings MUST be kept in the repository.

#### Scenario: Settings in repo
- **WHEN** a new environment is set up from the repository
- **THEN** its Auth settings, rate limits included, come from the committed configuration

### Requirement: Scheduled-job health endpoint
<!-- source: TPRD §9.1 · D-15 -->
The system SHALL expose an unauthenticated `health` Edge Function. It SHALL return 200 `{status:"ok"}`, or 503 `{status:"stale", jobs:[names]}` when `cron.job_run_details` shows no success for `notify-unlocked-capsules` in 5 min, `create-reminders` in 30 min, or `cleanup-orphan-files` in 26 h. It MUST return no data beyond job names.

#### Scenario: Stalled unlock job
- **WHEN** `notify-unlocked-capsules` has not succeeded for 6 minutes
- **THEN** `health` returns 503 with `jobs` containing `notify-unlocked-capsules`

### Requirement: Cold-load performance budget
<!-- source: TPRD §10, §11 · NFR-03 · D-13 -->
Every screen SHALL be interactive within 3 s on a 20 Mbps connection, including the first cold visit. A Playwright test MUST measure this on the staging build from the first implementation ticket, and MUST stay in the pipeline permanently. *MVP (ADR-0013): measured on the release build served by the local emulator; the staging measurement is deferred.*

#### Scenario: Throttled cold load
- **WHEN** the staging build is loaded cold at 20 Mbps
- **THEN** the first screen is interactive within 3 s

### Requirement: Responsive across supported browsers
<!-- source: TPRD §10 · NFR-04 -->
Layouts SHALL work from 360 px to 1920 px on the latest two versions of Chrome, Safari, Edge and Firefox. They SHALL use one breakpoints file: < 600 px one column, 600–1023 px two columns, ≥ 1024 px 3–4 columns with a 1280 px max width. Layouts MUST NOT use fixed widths.

#### Scenario: Smallest width
- **WHEN** the Timeline is shown at 360 px
- **THEN** cards are in one column and nothing overflows

### Requirement: Delivery pipeline with production gate
<!-- source: TPRD §11 · D-19 -->
The system SHALL deploy through GitHub Actions in this order: analyse + unit tests + pgTAP → staging deploy → Playwright → manual approval → production. Local, staging and production MUST be separate Supabase projects and separate Cloudflare Pages projects, with secrets kept in separate GitHub Environments. Auth settings, bucket limits and `_headers` MUST be kept in the repository.

*MVP (ADR-0013): deferred. CI runs analyse, tests and local Playwright only; there is no staging or production deploy.*

#### Scenario: Production needs a reviewer
- **WHEN** staging Playwright passes
- **THEN** production deploys only after a required reviewer approves the `production` environment

### Requirement: Uniform error shape
<!-- source: TPRD §8 · ADR-0005 -->
Edge Function errors SHALL return `{ "error": { "code", "message" } }`. RPC errors SHALL be raised with the TPRD §8 code as the message and any extra data as JSON in the detail. Codes are those listed in TPRD §8.

#### Scenario: Edge Function error
- **WHEN** `delete-capsule` is called without `confirm_permanent`
- **THEN** the body is `{ "error": { "code": "CONFIRMATION_REQUIRED", "message": … } }`

#### Scenario: RPC error with extra data
- **WHEN** `seal_capsule` refuses a Draft with no cover and no Message
- **THEN** the error message is `MISSING_FIELDS` and the detail is `["cover","message"]`
- **AND** nothing is changed

---

## Capability: `auth-and-profile`

### Requirement: Sign up and verify before login
<!-- source: FR-01 · TPRD §6.1, §7.1 -->
The system SHALL let a user sign up with full name, email and password, and SHALL show a "check your email" screen afterwards. "Confirm email" MUST be on, so an unverified user gets no session. A login attempt before verification MUST show a clear error. Auth redirect URLs MUST be limited to the app's domains.

#### Scenario: Unverified login refused
- **WHEN** a user who has not verified their email tries to log in
- **THEN** no session is created
- **AND** a clear error explains that verification is needed

### Requirement: Auth errors are clear and separate
<!-- source: FR-01 · TPRD §6.1, §7.1, §9.2 · Supabase Auth error codes · A4 decision (29 Nov 2026) -->
Auth failures SHALL be identified by Supabase's Auth error code and shown with the texts in Decisions › Error mapping. They MUST map to Auth-specific `AppError` cases and MUST NOT reuse AI cases. A failed login MUST NOT reveal whether the email has an account.

#### Scenario: Wrong password
- **WHEN** a user logs in with a registered email and a wrong password
- **THEN** they see "Email or password is incorrect."

#### Scenario: Unknown email
- **WHEN** a user logs in with an email that has no account
- **THEN** they see the same "Email or password is incorrect."

#### Scenario: Expired reset link
- **WHEN** a reset link is opened after it expired
- **THEN** the user sees "This reset link has expired. Request a new one." with a link to Forgot password

#### Scenario: Auth rate limit is not the AI limit
- **WHEN** Auth returns 429 `over_request_rate_limit`
- **THEN** the user sees "Too many attempts. Wait a few minutes and try again."
- **AND** never the Daily AI limit text

### Requirement: User deletion is blocked while linked to Capsules
<!-- source: BR-01, BR-02 · TPRD §5 · G-1 decision (29 Nov 2026) -->
The MVP SHALL offer no account deletion. Foreign keys `capsules.owner_id`, `messages.author_id`, `photos.uploader_id` and `capsule_recipients.recipient_user_id` MUST use ON DELETE RESTRICT, so a user who owns a Capsule or is a Linked Recipient cannot be deleted.

#### Scenario: Dashboard delete of an Owner
- **WHEN** a user who owns a Sealed Capsule is deleted from `auth.users`
- **THEN** the delete fails and the Capsule is unchanged

#### Scenario: Dashboard delete of a Linked Recipient
- **WHEN** a user who is a Linked Recipient is deleted from `auth.users`
- **THEN** the delete fails and the Owner's Capsule is unchanged

### Requirement: Session handling
<!-- source: TPRD §6.1, §9.2 -->
`supabase_flutter` SHALL manage the JWT access and refresh tokens. When a request returns 401, the client SHALL refresh the session silently. If the refresh fails, it MUST send the user back to Log in.

#### Scenario: Expired access token
- **WHEN** a request returns 401 and the refresh token is still valid
- **THEN** the session refreshes without the user noticing

#### Scenario: Refresh fails
- **WHEN** a request returns 401 and the refresh fails
- **THEN** the user lands on Log in

### Requirement: Password policy
<!-- source: FR-01 · TPRD §6.1, §9.2 -->
Passwords SHALL be at least 8 characters and include a letter and a number. The rule MUST be enforced by the Auth password policy and also checked in the form.

#### Scenario: Weak password
- **WHEN** a user signs up with `abcdefgh`
- **THEN** the form shows an inline error and sign-up does not proceed

### Requirement: Password reset link valid for one hour
<!-- source: FR-01 · TPRD §6.1 -->
The system SHALL send a one-time reset link through `resetPasswordForEmail`. The link SHALL lead to `/reset-password`, and it MUST expire after 3600 s.

#### Scenario: Expired link
- **WHEN** a reset link is used more than 1 hour after it was sent
- **THEN** the password is not changed

### Requirement: Profile created on sign-up with Home Time Zone
<!-- source: TPRD §4, §6.1 · D-04 -->
On sign-up, `handle_new_user` SHALL create the user's `profiles` row with `full_name` (required, ≤ 80), `reminders_enabled = true`, and `home_time_zone` set to the browser's IANA zone. That zone MUST be checked against `pg_timezone_names`.

#### Scenario: New profile
- **WHEN** a user signs up from a browser in `Asia/Dhaka`
- **THEN** their profile has `home_time_zone = 'Asia/Dhaka'` and reminders on

### Requirement: Editable profile
<!-- source: FR-01 · TPRD §6.1, §7.1 · D-04 · Req PRD §8.2 -->
Profile Settings SHALL let a user update their name, profile photo, password, Reminder setting and **Home Time Zone**, the last one through a searchable IANA picker, and SHALL let them log out. The account email MUST NOT be changeable in the MVP.

#### Scenario: Turn Reminders off
- **WHEN** a user turns Reminders off and saves
- **THEN** `reminders_enabled` is false

#### Scenario: Email is not editable
- **WHEN** a user opens Profile Settings
- **THEN** no control to change the email is offered

### Requirement: Home Time Zone mismatch prompt
<!-- source: TPRD §6.1 · D-04 -->
On app start, when the browser's IANA zone differs from `home_time_zone`, the system SHALL show a dismissible prompt: "Your device is in {zone}. Update your time zone?" A change MUST affect only Capsules sealed afterwards.

#### Scenario: Travelling user
- **WHEN** a user whose Home Time Zone is `Asia/Dhaka` opens the app from `Europe/London`
- **THEN** the prompt offers to switch to `Europe/London`
- **AND** accepting it does not change any Capsule Time Zone already sealed

### Requirement: Avatar storage
<!-- source: TPRD §6.3, §7.1, §7.4 · G-8 decision (29 Nov 2026) -->
Profile photos SHALL be stored at `avatars/{user_id}/avatar.{ext}`, using the same type and size rules as capsule photos. Only the user MAY write their own folder. An avatar SHALL be readable by its own user, and by a user who is the Owner or Linked Recipient of a non-draft Capsule with that profile's user (via `is_capsule_member`). Drafts and Pending Recipients MUST NOT grant avatar access.

#### Scenario: Stranger cannot read avatar
- **WHEN** a user who shares no Capsule with another user requests that user's avatar
- **THEN** the request is refused

#### Scenario: Linked pair can read each other
- **WHEN** Sam is the Linked Recipient of Rina's Sealed Capsule
- **THEN** Rina can read Sam's avatar and Sam can read Rina's

#### Scenario: Draft grants nothing
- **WHEN** Rina has only a Draft addressed to Sam's email
- **THEN** neither can read the other's avatar

---

## Capability: `capsule-authoring-and-sealing`

### Requirement: Drafts are private and freely editable
<!-- source: FR-02 · TPRD §6.3, §6.4, §7.2 -->
An Owner SHALL create a Draft by inserting `capsules` and `messages` rows, plus a `capsule_recipients` row once a Recipient is given. A Draft and all of its content MUST be visible and changeable only by its Owner. A Draft MAY hold incomplete fields.

#### Scenario: Recipient cannot see a Draft
- **WHEN** a Draft is addressed to another user's verified email
- **THEN** that user sees nothing of it

### Requirement: Single, permanent Owner
<!-- source: BR-01 · TPRD §5, §12 -->
`capsules.owner_id` SHALL default to `auth.uid()`. The authenticated role MUST NOT be able to write `owner_id`, so ownership never changes.

#### Scenario: Ownership transfer attempt
- **WHEN** an Owner sends an update that sets `owner_id` to another user
- **THEN** the database refuses it on column privileges

### Requirement: Client-writable columns are limited
<!-- source: TPRD §6.3 · ADR-0003 · D-11 -->
The authenticated role SHALL insert and update only `title`, `category`, `custom_label`, `cover_path` and `opening_date` on `capsules`, and only `recipient_name`, `recipient_email` and `is_self` on `capsule_recipients`. All other protected columns MUST be written only by security-definer functions and triggers.

#### Scenario: Direct seal attempt
- **WHEN** an Owner updates `status = 'sealed'` directly through REST
- **THEN** the database refuses it

### Requirement: Category and Custom Label
<!-- source: TPRD §5, §7.2, §9.2 · D-05 -->
A Capsule's Category SHALL be one of Personal, Celebration, Relationship or Other. Choosing Other MUST show a required Custom Label (≤ 30). A Custom Label MUST be allowed only when the Category is Other.

#### Scenario: Other without a label
- **WHEN** an Owner seals a Capsule with Category Other and no Custom Label
- **THEN** sealing fails with MISSING_FIELDS

### Requirement: Recipient is Myself or Someone else
<!-- source: FR-02 · TPRD §7.2, §9.2 · D-21 -->
*Myself* SHALL fill in the Owner's name and email and set `is_self`. *Someone else* SHALL take a name (≤ 80) and email. Emails MUST be stored trimmed and lower-case. Under *Someone else*, the Owner's own email MUST be rejected with "That's your own email. Choose 'Myself' instead."

#### Scenario: Own email under Someone else
- **WHEN** an Owner enters ` Me@Example.com ` under *Someone else* and their account email is `me@example.com`
- **THEN** the form shows "That's your own email. Choose 'Myself' instead."
- **AND** `seal_capsule` would return RECIPIENT_IS_OWNER

### Requirement: Recipient is optional until sealing
<!-- source: FR-02 · TPRD §5, §6.2, §6.3, §7.2 · G-6 decision (29 Nov 2026) -->
A Draft MAY have no Recipient. The Recipient row SHALL exist only once *Myself* is chosen or both a name and a valid email are given, and the Owner MAY change or remove it while the Capsule is a Draft. Sealing without a Recipient MUST return MISSING_FIELDS listing `recipient`. A Draft MUST NOT be linked or visible to anyone but its Owner.

#### Scenario: Save a Draft with no Recipient
- **WHEN** an Owner saves a Draft with a title and Message but no Recipient
- **THEN** the Draft is saved and has no Recipient row

#### Scenario: Add the Recipient later
- **WHEN** an Owner reopens that Draft and chooses *Someone else* with a name and email
- **THEN** the Recipient is saved on the Draft

#### Scenario: Change or remove the Recipient
- **WHEN** an Owner switches a Draft's Recipient from *Someone else* to *Myself*, or clears it
- **THEN** the Recipient row is updated, or removed

#### Scenario: Seal without a Recipient
- **WHEN** an Owner seals a Draft that has no Recipient
- **THEN** `seal_capsule` returns MISSING_FIELDS with `recipient` in the detail
- **AND** the Capsule stays a Draft

#### Scenario: Half-filled Recipient
- **WHEN** an Owner enters a name under *Someone else* but no email, and saves
- **THEN** the rest of the Draft is saved, no Recipient row is created, and the email field shows an inline error

#### Scenario: Addressed Draft is not shared
- **WHEN** a Draft's Recipient email matches another verified account
- **THEN** no linking happens and that account sees nothing until the Capsule is sealed

### Requirement: Text limits and live counter
<!-- source: TPRD §9.2 · D-06 -->
Limits SHALL be: title 80, Message 10,000, recipient name 80, caption 150, photo description 500, full name 80, Custom Label 30. Each limit MUST be enforced by a check constraint. A live CharacterCounter MUST appear once a field reaches 80% of its limit.

#### Scenario: Counter appears
- **WHEN** the title reaches 64 characters
- **THEN** a counter is shown next to the title field

#### Scenario: Server limit lands on the right field
- **WHEN** an 81-character title reaches the server past the client check
- **THEN** the title field shows the error

#### Scenario: Constraint names follow the convention
- **WHEN** the pgTAP suite runs
- **THEN** every check constraint is named `ck_<table>__<column>__<rule>`

### Requirement: Sealing requires confirmation and states the no-contact rule
<!-- source: FR-02 · TPRD §7.2 · D-01 -->
Sealing SHALL be preceded by a ConfirmDialog. When the Recipient is not the Owner, the dialog MUST also say "TimeCapsule won't contact {email}. Make sure they know."

#### Scenario: Seal to someone else
- **WHEN** an Owner taps Seal on a Capsule addressed to `sam@example.com`
- **THEN** the dialog warns "TimeCapsule won't contact sam@example.com. Make sure they know."

### Requirement: `seal_capsule` validates and seals atomically
<!-- source: TPRD §7.2, §7.5, §8 · BR-02 · ADR-0003 -->
`rpc/seal_capsule(p_capsule_id)` SHALL lock the row. In one transaction it checks the caller is Owner and the status is Draft, checks that title, Message, Category (+ Custom Label), cover, Recipient and Opening Date are present, rejects the Owner's email, validates the Opening Date, then sets `status`, `sealed_at`, `capsule_time_zone` and `unlock_at`, links the Recipient, and returns `{status, unlock_at}`.

#### Scenario: Missing fields
- **WHEN** an Owner seals a Draft with no cover and no Message
- **THEN** it returns MISSING_FIELDS with detail `["cover","message"]`
- **AND** the editor marks both fields
- **AND** the Capsule stays a Draft

#### Scenario: Not the owner
- **WHEN** another user calls `seal_capsule` on the Capsule
- **THEN** it returns CAPSULE_NOT_FOUND

#### Scenario: Already sealed
- **WHEN** an Owner calls `seal_capsule` on a Sealed Capsule
- **THEN** it returns NOT_DRAFT

#### Scenario: Photos are optional
- **WHEN** a complete Draft has no Photos
- **THEN** sealing succeeds

### Requirement: Sealed Capsules are immutable
<!-- source: FR-02 · BR-05 · TPRD §6.4 · ADR-0003, ADR-0005 · A2 decision (29 Nov 2026) -->
The `capsules_immutable` trigger SHALL reject, with `NOT_DRAFT`, any update of a `capsules` row whose current status is not `draft`. Clients MUST NOT be able to change the Messages, Photos or client-writable Recipient columns (`recipient_name`, `recipient_email`, `is_self`) of a Sealed Capsule. Only recipient linking and `mark_capsule_opened` MAY set `recipient_user_id`, `linked_at` and `first_opened_at`.

#### Scenario: Edit after sealing
- **WHEN** an Owner tries to change the title of a Sealed Capsule
- **THEN** the update is rejected
- **AND** the editor offers no edit controls for it

#### Scenario: Stale tab
- **WHEN** Tab A seals a Draft and Tab B, still open on the editor, saves a title change or presses Seal
- **THEN** Tab B shows "This capsule is already sealed and can't be changed."
- **AND** opens Capsule Details (Locked view), dropping its unsaved edits

#### Scenario: Recipient email frozen
- **WHEN** an Owner updates `recipient_email` of a Sealed Capsule
- **THEN** the update is rejected

#### Scenario: Linking after seal still works
- **WHEN** a Pending Recipient of a Sealed Capsule verifies their account
- **THEN** recipient linking sets `recipient_user_id` and `linked_at` on that Recipient row

### Requirement: Invite Message after sealing
<!-- source: TPRD §7.2 · ADR-0001 · D-01, D-22 -->
After sealing a Capsule addressed to someone else, the system SHALL show a "Let {name} know" panel. It holds copyable text and a generic link to the sign-up page. The text MAY include the Recipient's name and email. It MUST NOT include the title, Message, Photos or Opening Date. The panel MUST be reopenable from the Owner's Capsule Details. No email is sent.

#### Scenario: Reopen later
- **WHEN** an Owner opens Capsule Details of a Sealed Capsule addressed to someone else
- **THEN** the Invite Message panel can be opened again

#### Scenario: Self-addressed
- **WHEN** an Owner seals a Self-addressed Capsule
- **THEN** no Invite Message panel is shown

### Requirement: Deleting Drafts
<!-- source: FR-02 · BR-02 · TPRD §6.3, §7.2 -->
An Owner SHALL delete a Draft through REST after a ConfirmDialog. RLS MUST allow the Owner to delete only Drafts. The Draft's stored files SHALL be removed by the daily orphan cleanup.

#### Scenario: Owner deletes a Draft
- **WHEN** an Owner confirms deleting a Draft
- **THEN** its rows are gone and its files are removed within the next cleanup run (older than 24 h)

### Requirement: Permanent delete of a Sealed Capsule
<!-- source: BR-02 · TPRD §7.2, §8 · ADR-0003 · G-10 decision (29 Nov 2026) -->
`functions/delete-capsule {capsule_id, confirm_permanent}` SHALL return 403 for a caller who is not the Owner, and 400 CONFIRMATION_REQUIRED unless `confirm_permanent` is true. Otherwise it deletes the Storage objects, then the row, so child rows cascade. The UI MUST show a second confirmation first. The function MUST be safe to retry: objects already gone are not an error. On failure the UI SHALL say the delete did not finish and offer a retry.

#### Scenario: Missing second confirmation
- **WHEN** `delete-capsule` is called with `confirm_permanent: false`
- **THEN** it returns 400 CONFIRMATION_REQUIRED and nothing is deleted

#### Scenario: Recipient loses access
- **WHEN** an Owner permanently deletes a Sealed Capsule
- **THEN** the Linked Recipient no longer sees it, its Notifications are gone (cascade), and its files are deleted

#### Scenario: Owner cannot delete Sealed through REST
- **WHEN** an Owner deletes a Sealed Capsule directly through REST
- **THEN** RLS refuses it

#### Scenario: Confirmation flag missing in the client
- **WHEN** the client calls `delete-capsule` without `confirm_permanent`
- **THEN** nothing is deleted, the user sees "Something went wrong. Please try again." and a scrubbed Sentry event is sent

#### Scenario: Retry after partial failure
- **WHEN** the files were deleted but the row delete failed, and the Owner retries
- **THEN** the row is deleted and the Capsule is gone for Owner and Recipient

### Requirement: Author and uploader are the caller
<!-- source: TPRD §5, §6.3 · Req PRD §9.2 · G-12 decision (29 Nov 2026) -->
`messages.author_id` and `photos.uploader_id` SHALL default to `auth.uid()`. RLS MUST reject an insert or update where either differs from `auth.uid()`.

#### Scenario: Forged author
- **WHEN** an Owner inserts a Message into their Draft with another user's `author_id`
- **THEN** the insert is rejected

---

## Capability: `ai-message-assistant`

### Requirement: Generation inputs and output
<!-- source: FR-03 · TPRD §7.3, §9.2 · D-06 -->
`functions/generate-message` SHALL accept `description` (required, ≤ 1,000), `tone` (emotional, motivational, friendly or inspirational), and optional `recipient` and `occasion` (≤ 100 each). It SHALL return `{text, remaining_today}`. Invalid input MUST return 400 VALIDATION.

#### Scenario: Description too long
- **WHEN** a description of 1,001 characters is sent
- **THEN** the function returns 400 VALIDATION and makes no OpenAI call

### Requirement: Only assistant inputs reach OpenAI
<!-- source: BR-04 · TPRD §7.3 · NFR-01 -->
The function SHALL send OpenAI only the four inputs, plus a server-side system prompt asking for a plain-text personal message in the chosen tone. It MUST NOT send any stored Capsule content. It MUST log only user id, tone, latency and status.

#### Scenario: Existing Message not sent
- **WHEN** a user generates while their Draft already has Message text
- **THEN** the OpenAI request contains only the assistant inputs

### Requirement: A Generation is a suggestion only
<!-- source: BR-07 · TPRD §7.3 -->
The function MUST NOT write to `messages`. The client SHALL show the Generation as a preview with *Regenerate* and *Use this message*. *Use this message* copies the text into the editor. Saving then sets `ai_assisted = true`.

#### Scenario: Generate then leave
- **WHEN** a user generates a message and closes the assistant without using it
- **THEN** the Capsule's Message is unchanged

### Requirement: Daily AI Allowance of 20 successful Generations
<!-- source: BR-07 · TPRD §7.3 · D-07, D-08 -->
Each user SHALL get 20 successful Generations per calendar day in their Home Time Zone. `reserve_ai_generation` SHALL take a per-user lock and count today's `used` rows plus `reserved` rows younger than 60 s. At 20 it returns AI_LIMIT_REACHED (429). Failed or timed-out attempts MUST be released and not counted.

#### Scenario: 21st request
- **WHEN** a user with 20 successful Generations today asks again
- **THEN** the function returns 429 AI_LIMIT_REACHED
- **AND** the UI says "Daily AI limit reached – it resets at midnight. You can still write your message yourself"

#### Scenario: Parallel requests
- **WHEN** a user with 19 used Generations sends 5 requests at once
- **THEN** at most one succeeds

#### Scenario: Failure not counted
- **WHEN** OpenAI times out at 20 s
- **THEN** the function returns 504 AI_UNAVAILABLE and `remaining_today` is unchanged

### Requirement: Allowance functions callable only by the service role
<!-- source: TPRD §4, §6.3, §7.3 -->
`reserve_ai_generation` and `finish_ai_generation` SHALL be executable only by the service role. `ai_usage` MUST store user, tone, status and time, and MUST NOT store the description or generated text. Users MAY read only their own rows.

#### Scenario: Client tries to release a slot
- **WHEN** an authenticated user calls `finish_ai_generation(id, 'released')`
- **THEN** the call is refused

### Requirement: The capsule flow works without AI
<!-- source: FR-03 · Req PRD §6.3 · TPRD §7.3, §9.2 -->
When the limit is reached or the AI fails (502/504), manual writing SHALL stay available, and the UI MUST say "AI is unavailable right now" for failures.

#### Scenario: OpenAI down
- **WHEN** OpenAI returns an error
- **THEN** the user can still type and seal their Message

### Requirement: AI latency target
<!-- source: NFR-03 · TPRD §7.3, §10 · D-09 -->
95% of Generations SHALL finish in under 15 s. The function SHALL use a small, fast model set by `OPENAI_MODEL`, and MUST abort at 20 s.

#### Scenario: Slow call
- **WHEN** OpenAI has not answered after 20 s
- **THEN** the function aborts and returns 504

---

## Capability: `capsule-photos`

### Requirement: Private buckets and paths
<!-- source: TPRD §7.4 · BR-03 · NFR-02 -->
Buckets `capsule-photos` (`{capsule_id}/{photo_id}.{ext}`), `capsule-covers` (`{capsule_id}/cover.{ext}`) and `avatars` SHALL be private. They SHALL allow only JPEG, PNG and WebP up to 10 MB. Storage policies MUST read the id from the first path segment.

#### Scenario: GIF upload
- **WHEN** a GIF is uploaded directly to `capsule-photos`
- **THEN** Storage rejects it

### Requirement: Upload to Drafts only, with per-file results
<!-- source: FR-04 · TPRD §7.4 -->
Photos SHALL be added only while the Capsule is a Draft. Before upload, the client SHALL reject each invalid file, giving its reason, and SHALL continue with the valid files, running up to 3 uploads in parallel with progress. The reasons are "Not JPG, PNG or WebP", "Larger than 10 MB" and "Limit of 30 photos reached".

#### Scenario: Mixed selection
- **WHEN** a user picks 3 valid JPGs, one 12 MB PNG and one GIF
- **THEN** the 3 JPGs upload
- **AND** the other two are listed with their reasons

#### Scenario: Server rejects a file
- **WHEN** the server rejects one file of a batch with 400, 413 or 415
- **THEN** that file shows its reason
- **AND** the other files continue

### Requirement: 30-photo limit enforced on the server
<!-- source: FR-04 · TPRD §4, §7.4 · ADR-0005 · A3 decision (29 Nov 2026) -->
The `photos_limit` trigger SHALL block a 31st photo for a Capsule with `PHOTO_LIMIT_REACHED`. The server MUST re-check type, size, limit and draft-only rules, whatever the client did.

#### Scenario: 31st photo
- **WHEN** a Capsule with 30 photos gets another `photos` insert
- **THEN** the insert is rejected

#### Scenario: Two tabs race for the last slot
- **WHEN** a Draft has 29 Photos and two tabs each upload one at the same time
- **THEN** one succeeds, the other shows "Limit of 30 photos reached" on that file
- **AND** that file's uploaded object is deleted

### Requirement: Caption and description
<!-- source: FR-04 · TPRD §5, §9.2 -->
Each Photo SHALL have an optional caption (≤ 150) and description (≤ 500), editable while the Capsule is a Draft.

#### Scenario: Captions kept
- **WHEN** a user saves captions on a Draft and later unlocks the Capsule
- **THEN** the gallery shows each caption and description

### Requirement: Failed row insert cleans up its file
<!-- source: TPRD §7.4 · D-16 -->
If the `photos` row insert fails after upload, the client SHALL delete the uploaded object. The daily `cleanup-orphan-files` run (triggered by `pg_cron` through `pg_net`) SHALL also delete any object in the three buckets that has no matching `photos.storage_path`, `capsules.cover_path` or `profiles.avatar_path` and is older than 24 hours.

#### Scenario: Replaced cover
- **WHEN** an Owner replaces a Draft's cover and 25 hours pass
- **THEN** the old cover file is deleted by the cleanup

### Requirement: Gallery via short-lived signed URLs
<!-- source: BR-03 · TPRD §7.4, §10 -->
The gallery SHALL request signed URLs in one batch per gallery with `expiresIn: 3600`. It MUST NOT store them, and it SHALL lazy-load images on scroll. Storage RLS MUST refuse to sign Photos of a Capsule whose content is not readable.

#### Scenario: Sealed photo
- **WHEN** an Owner requests a signed URL for a Photo of their Sealed, not yet Unlocked Capsule
- **THEN** signing is refused

#### Scenario: Cover is visible when locked
- **WHEN** a Linked Recipient views a Sealed Capsule before its Unlock Moment
- **THEN** its cover is shown (readable by `is_capsule_member`)

---

## Capability: `scheduling-and-unlock`

### Requirement: Opening Date range
<!-- source: FR-05 · TPRD §7.5, §9.2 -->
At sealing, the Opening Date SHALL be between today + 1 day and today + 10 years, where today is the server date in the Owner's Home Time Zone. This MUST be enforced in the date picker and in `seal_capsule` (INVALID_OPENING_DATE). Drafts MAY hold any date or none.

#### Scenario: Today chosen
- **WHEN** an Owner seals with today's date
- **THEN** sealing fails with INVALID_OPENING_DATE

#### Scenario: Stale draft date
- **WHEN** a Draft saved last month with a date that has now passed is sealed
- **THEN** sealing fails with INVALID_OPENING_DATE

### Requirement: Unlock Moment computed and frozen at sealing
<!-- source: FR-05 · TPRD §7.5 · D-04 · ADR-0003 -->
> **Amended by ADR-0017 (2 Dec 2026):** an optional Opening Time (`opening_time`, HH:MM, null = midnight) is added to the Opening Date; `unlock_at = (opening_date + coalesce(opening_time, '00:00'))::timestamp AT TIME ZONE capsule_time_zone`, and sealing accepts any future moment up to 10 years ahead (was: tomorrow at the earliest).

`seal_capsule` SHALL copy `home_time_zone` into `capsule_time_zone` and SHALL set `unlock_at = opening_date::timestamp AT TIME ZONE capsule_time_zone`. Later Home Time Zone changes MUST NOT move it. When DST skips midnight, Postgres's first valid local time applies.

#### Scenario: Dhaka midnight
- **WHEN** an Owner in `Asia/Dhaka` seals with Opening Date 1 March 2027
- **THEN** `unlock_at` is 2027-02-28 18:00 UTC

### Requirement: Server time alone decides access
<!-- source: BR-05 · FR-05 · TPRD §6.3, §7.5 · ADR-0002 -->
Content SHALL be readable only through `can_read_content(c) = (owner AND draft) OR (member AND not draft AND now() >= unlock_at)`. This applies to the Owner too. Access MUST open as soon as `now() >= unlock_at` and MUST NOT wait for any job.

#### Scenario: Device clock moved forward
- **WHEN** a user moves their device clock (Playwright `page.clock`) past the Opening Date
- **THEN** the content stays hidden

#### Scenario: Unlock job stalled
- **WHEN** the Unlock Moment passes while `notify-unlocked-capsules` is down
- **THEN** Owner and Linked Recipient can read the content anyway

### Requirement: Unlocked is never stored
<!-- source: TPRD §5, §6.4 · ADR-0002 · D-10 -->
Stored `capsule_status` SHALL be only `draft` or `sealed`. An `unlocked_at` column MUST NOT exist, and jobs MUST NOT write to `capsules`.

#### Scenario: After unlock
- **WHEN** a Capsule's Unlock Moment has passed
- **THEN** its stored status is still `sealed`

### Requirement: Countdown from a server-time offset
<!-- source: FR-05 · TPRD §7.5 -->
On load, the client SHALL call `rpc/server_time` and keep `offset = serverNow − deviceNow`. Every second it SHALL show `unlock_at − (deviceNow + offset)`. At zero it SHALL reload and let the server decide. Dates SHALL be shown in the viewer's local time with the zone name.

#### Scenario: Wrong device clock
- **WHEN** a device clock is 2 hours fast
- **THEN** the countdown still shows the true remaining time

### Requirement: First opened is recorded
<!-- source: TPRD §4, §7.5, §8 -->
On the first view after unlock, the client SHALL call `rpc/mark_capsule_opened`, which sets `first_opened_at` once.

#### Scenario: Second view
- **WHEN** the Capsule is opened again
- **THEN** `first_opened_at` keeps its first value

### Requirement: Capsule Details views
<!-- source: Req PRD §8.2 · TPRD §3, §6.4, §14.3 -->
Capsule Details – Locked SHALL show cover, title, Recipient, Opening Date and Countdown, and no Message or Photos. Capsule Details – Unlocked SHALL show the Message (Lora 18/30, 680 px reading width) and the Photo gallery with captions, read-only.

#### Scenario: Locked view
- **WHEN** a Linked Recipient opens a Sealed Capsule before its Unlock Moment
- **THEN** they see metadata and the Countdown only

---

## Capability: `notifications-and-recipient-linking`

### Requirement: Exact-email Recipient linking
<!-- source: BR-06 · TPRD §6.2 · D-02 -->
When an account is verified, and when a Capsule is sealed, the system SHALL set `recipient_user_id` and `linked_at` on every Recipient row of a non-draft Capsule whose email **exactly** matches a verified account. RLS MUST check `recipient_user_id = auth.uid()` on every request.

#### Scenario: Different email
- **WHEN** a Recipient signs up with `sam+x@example.com` for a Capsule addressed to `sam@example.com`
- **THEN** they are not linked and see nothing

### Requirement: Catch-up Notification on linking
<!-- source: TPRD §6.2, §7.6 · D-02, D-03, D-23 -->
For each newly linked row, the system SHALL create one unread Catch-up Notification (created at link time). Its type is `unlocked` if `now() >= unlock_at`, else `sealed`. It MUST be skipped when `is_self`. Missed Reminders MUST NOT be created.

#### Scenario: Pending Recipient signs up after unlock
- **WHEN** a Pending Recipient verifies an account after the Unlock Moment
- **THEN** they get exactly one unread `unlocked` Notification for that Capsule and no Reminders

### Requirement: Notification types and triggers
<!-- source: FR-06 · TPRD §7.6 · D-03 -->
`sealed` SHALL go to the Linked Recipient at sealing, never for a Self-addressed Capsule. `reminder_7d` and `reminder_1d` SHALL go to the Owner and Linked Recipient with Reminders on. `unlocked` SHALL go to both when the Unlock Moment passes (one row when `is_self`). `(user_id, capsule_id, type)` MUST be unique.

#### Scenario: Self-addressed seal
- **WHEN** an Owner seals a Self-addressed Capsule
- **THEN** no `sealed` Notification is created

### Requirement: Unlock notification job
<!-- source: TPRD §4, §7.5 · ADR-0002 -->
`notify-unlocked-capsules` SHALL run every minute. It inserts `unlocked` Notifications for Sealed Capsules with `unlock_at <= now()` that lack one, using `ON CONFLICT DO NOTHING`. It MUST NOT write to `capsules`.

#### Scenario: Job rerun
- **WHEN** the job runs twice in the same minute
- **THEN** each person has one `unlocked` Notification for the Capsule

### Requirement: Reminder job
<!-- source: FR-06 · TPRD §4, §7.6 · D-02 -->
`create-reminders` SHALL run every 15 minutes with `ON CONFLICT DO NOTHING`. It checks `reminders_enabled` only for Reminders, and skips a Reminder whose time had already passed when that person gained access (`sealed_at` for the Owner, `linked_at` for the Recipient).

#### Scenario: Sealed 3 days before opening
- **WHEN** a Capsule is sealed 3 days before its Unlock Moment
- **THEN** only `reminder_1d` is created, not `reminder_7d`

#### Scenario: Reminders off
- **WHEN** a Linked Recipient has Reminders off
- **THEN** they get no Reminders but still get `sealed` and `unlocked`

### Requirement: Notifications carry no content
<!-- source: FR-06 · BR-04 · TPRD §5, §7.6 -->
A Notification SHALL show only its type, the Capsule title and the Opening Date. The `notifications` table MUST hold no Message or Photo content.

#### Scenario: List item
- **WHEN** a user opens Notifications
- **THEN** each item shows type, title and Opening Date only

### Requirement: Bell, list and read state
<!-- source: FR-06 · TPRD §7.6, §8 -->
The bell SHALL show the unread count (`HEAD … read_at=is.null`, `Prefer: count=exact`). The list SHALL be newest first. Tapping an item calls `mark_notification_read` and opens the Capsule. Notifications SHALL load when the app opens and when the Timeline or Notifications screen opens.

#### Scenario: Tap unread item
- **WHEN** a user taps an unread Notification
- **THEN** it is marked read, the count drops by one, and the Capsule opens

---

## Capability: `memory-timeline`

### Requirement: Timeline contents
<!-- source: FR-07 · TPRD §7.7 -->
The Timeline SHALL read the `capsule_timeline` view (security invoker, so RLS applies). The view returns Capsules the user owns plus non-draft Capsules they receive, each with `role` (created or received) and `display_status`.

#### Scenario: Received draft hidden
- **WHEN** another Owner has a Draft addressed to the user
- **THEN** it is not on the user's Timeline

### Requirement: Display status is derived
<!-- source: FR-07 · TPRD §7.7 · ADR-0002 -->
`display_status` SHALL be: `draft` · `unlocked` (sealed and `now() >= unlock_at`) · `upcoming` (sealed and `unlock_at − now() ≤ 30 days`) · `sealed`. These are checked in that order.

#### Scenario: Opens in 10 days
- **WHEN** a Sealed Capsule's Unlock Moment is 10 days away
- **THEN** its card shows the Upcoming badge and the Countdown

### Requirement: Card content
<!-- source: FR-07 · TPRD §3, §14.5 -->
Each CapsuleCard SHALL show the 16:9 cover, StatusBadge, title, Category (or the Custom Label in place of "Other"), Opening Date and Countdown.

#### Scenario: Custom Label shown
- **WHEN** a Capsule has Category Other and Custom Label "Graduation"
- **THEN** its card shows "Graduation"

### Requirement: Filter, sort and paginate
<!-- source: FR-07 · TPRD §7.7 · D-17 -->
Users SHALL filter by display status, Category and role. Custom Labels filter under Other. The sorts are *Opening soonest* (default: `opening_date` asc, undated last, then `created_at` desc, then id) and *Recently created* (`created_at` desc, then id). The Timeline SHALL load 20 cards per page with infinite scroll.

#### Scenario: Undated drafts last
- **WHEN** the default sort is used and some Drafts have no Opening Date
- **THEN** those Drafts appear after all dated Capsules

### Requirement: View choices remembered
<!-- source: FR-07 · TPRD §7.7 -->
The list/grid choice and the sort choice SHALL be saved in browser storage (`shared_preferences`) and restored on reload.

#### Scenario: Reload
- **WHEN** a user picks grid view and *Recently created*, then reloads
- **THEN** both choices are kept

---

## Capability: `visual-design-system`

### Requirement: Tokens in one theme file
<!-- source: TPRD §3, §14 · D-20, D-27, D-28 -->
All colours, sizes and fonts SHALL be defined as tokens in one theme file, based on Material 3 (surface tint off), in light mode only. Widgets MUST NOT use raw hex values or literal sizes.

#### Scenario: Raw colour
- **WHEN** the Flutter source is searched for colour hex literals
- **THEN** only the theme file contains them

### Requirement: Accessible contrast
<!-- source: TPRD §14.1, §14.7 · D-24 -->
Every text and control pairing SHALL meet WCAG 2.1 AA (4.5:1 normal text, 3:1 large text, icons and boundaries). Primary buttons MUST use Deep Plum on Dusty Rose. White on Dusty Rose MUST NOT be used. A unit test MUST assert every pairing in §14.1–14.2.

#### Scenario: Contrast test
- **WHEN** a token pairing falls below its ratio
- **THEN** the contrast unit test fails

### Requirement: Status never by colour alone
<!-- source: TPRD §14.1, §14.2 · Req PRD §8.1 -->
Every StatusBadge SHALL have an icon and a text label (Draft edit, Sealed lock, Upcoming hourglass, Unlocked lock_open), using the colours in TPRD §14.2.

#### Scenario: Badge semantics
- **WHEN** a screen reader reaches a badge
- **THEN** it reads the status text

### Requirement: Bundled fonts
<!-- source: TPRD §14.3 · D-25, D-26 -->
Lora (400, 500) and Inter (400, 500, 600) SHALL be bundled as Latin-subset assets. The `google_fonts` runtime fetch MUST be disabled.

#### Scenario: Offline font
- **WHEN** the app loads with font CDNs blocked
- **THEN** text renders in Lora and Inter

### Requirement: Accessibility basics
<!-- source: Req PRD §6.3 · TPRD §11, §14.4 – §14.7 -->
The app SHALL call `SemanticsBinding.instance.ensureSemantics()` at start-up and label key widgets. It SHALL give every interactive element a ≥ 48×48 px target and a 2 px `primaryStrong` keyboard focus ring, support 200% text scale without clipping, and honour reduced motion.

#### Scenario: 200% text
- **WHEN** Timeline and Capsule Details are shown at 200% text scale
- **THEN** no layout overflows

### Requirement: Visual regression and width coverage
<!-- source: TPRD §14.7, §10 · NFR-04 -->
Golden tests SHALL cover StatusBadge, CapsuleCard, buttons and inputs in their default, hover, focus, disabled and error states. Playwright SHALL run at 360, 768, 1280 and 1920 px.

#### Scenario: Focus state changes
- **WHEN** the focus ring of a button changes
- **THEN** its golden test fails until the golden is updated

#### Scenario: Widths
- **WHEN** the Playwright suite runs
- **THEN** each scenario runs at all four widths

### Requirement: Shared components and UI states
<!-- source: TPRD §3, §14.5 · Req PRD §8.1 · D-20 -->
Features SHALL use the shared StatusBadge, Countdown, CapsuleCard, ConfirmDialog and CharacterCounter. Every screen MUST have loading, empty and error states. User text MUST render as plain text. Before feature work, a throwaway UI prototype SHALL explore the Timeline, card and Capsule Details.

#### Scenario: HTML in a title
- **WHEN** a title contains `<b>hi</b>`
- **THEN** it is shown literally

#### Scenario: Offline
- **WHEN** the connection drops while editing a Draft
- **THEN** a retry banner shows and the unsaved text is kept

---

## Decisions

Most decisions come from Appendix A and the ADRs. Only the ones that shape the build are listed here.

### Code structure

> **Clean Architecture (30 Nov 2026, ADR-0011):** per feature, `domain/` (entities, abstract repository, pure rules), `data/` (dio repository, JSON mapping), `presentation/` (screens, widgets, notifiers), wired in a feature `providers.dart`. This replaces the four-layer list and the "no separate abstract interfaces" line below; imports, errors and the `core/` tree still apply.
> **Backend change:** the `supabase/` part of the tree below is replaced by `backend/` (NestJS). The `lib/` tree now lives under `frontend/`. Repositories wrap `dio` calls to the API instead of `supabase_flutter`, and throw `AppError` mapped from the ADR-0010 codes.
Decided 29 Nov 2026 (G-13, G-14). Source layers: TPRD §3 and ADR-0004.

- **Four layers, no use-case layer:** widgets → Riverpod controllers → repositories (wrapping `supabase_flutter`) → models. Widgets never call Supabase. Business rules stay in the database and Edge Functions.
- **Repositories are plain classes**, one `<Module>Repository` per feature, exposed by a provider. Tests override the provider with a fake that `implements` the class. There are no separate abstract interfaces.
- **Imports:** a feature imports only `core/`, never another feature. Models used by two or more features live in `core/models/`.
- **Errors:** repositories catch Supabase exceptions (`PostgrestException`, `FunctionException`, `StorageException`, `AuthException`, network errors) and throw one sealed `AppError` from `core/errors/`. Supabase types never leave `data/`. Controllers pass `AppError` through `AsyncValue`, and screens turn it into text. RPC error wire format: ADR-0005. Details in **Error mapping** below.
- One notifier style throughout (ADR-0004, O-4 decided 30 Nov 2026): class-based `Notifier` / `AsyncNotifier` with `NotifierProvider` / `AsyncNotifierProvider`, written by hand, no `riverpod_generator` or `build_runner`. Declarative router with an auth guard. Public routes are Landing, Sign up, Log in, Forgot password, auth callback and Reset password (TPRD §3).

```
lib/
├── main.dart
├── core/
│   ├── theme/          tokens + ThemeData (TPRD §14)
│   ├── widgets/        StatusBadge, Countdown, CapsuleCard, ConfirmDialog, CharacterCounter
│   ├── routing/        go_router + auth guard
│   ├── errors/         AppError + mapping helpers
│   ├── time/           server-time offset
│   ├── reporting/      Sentry + scrubbing
│   ├── supabase/       client provider
│   └── models/         models used by 2+ features
└── features/<module>/  auth, profile, capsule_editor, ai_assistant, photos,
    ├── presentation/   capsule_details, notifications, timeline
    ├── controllers/
    ├── data/           <Module>Repository
    └── models/         models only this module uses
test/                   mirrors lib/ (unit, widget, golden)
e2e/                    Playwright
web/_headers            HSTS + CSP
supabase/
├── config.toml         Auth settings, rate limits, buckets
├── migrations/
├── functions/          generate-message, delete-capsule, cleanup-orphan-files, health, _shared/
├── tests/              pgTAP
├── seed.sql
└── test-helpers/       time helper (local + staging only)
```

### Error mapping

> **Backend change (ADR-0010):** the API now returns `{ "error": { "code", "message", "details"? } }` with its own codes, and the client maps **by code only**. Behaviour and user texts in the table below are unchanged; only the source column changes:
>
> | Old source · code | New API code |
> |---|---|
> | postgrest `23514` check violation | `VALIDATION` with `details.fields` (the backend maps the `ck_…` name) |
> | postgrest `42501`, empty read, 0-row write re-checked as missing; function 403 | `CAPSULE_NOT_FOUND` (404) |
> | postgrest/function codes (`MISSING_FIELDS`, `NOT_DRAFT`, `PHOTO_LIMIT_REACHED`, `AI_LIMIT_REACHED`, …) | Same code, now in the API body |
> | storage 413 / 415 | `FILE_TOO_LARGE` / `FILE_TYPE_NOT_ALLOWED` |
> | auth `email_not_confirmed` | `EMAIL_NOT_VERIFIED` |
> | auth `invalid_credentials` | `INVALID_CREDENTIALS` |
> | auth `otp_expired`, `flow_state_expired` | `LINK_EXPIRED` |
> | auth `over_request_rate_limit`, `over_email_send_rate_limit` | `AUTH_RATE_LIMITED` (never shown as the AI limit) |
> | auth `weak_password` / `same_password` | `WEAK_PASSWORD` / `SAME_PASSWORD` |
> | auth `session_expired`, `refresh_token_not_found` | `SESSION_EXPIRED` |
Decided 29 Nov 2026 (A1–A8). Sources: TPRD §8, §9, §9.2, ADR-0005, and Supabase's own Auth error codes.

**Rule:** map by **(source, code)**, never by HTTP status alone. Sources are `postgrest`, `function`, `storage`, `auth` and `network`. Status is used only where no code exists (Storage 413/415, network).

| Source · code | `AppError` | User sees |
|---|---|---|
| postgrest · `MISSING_FIELDS` (detail: JSON list) | `validation(code, fields)` | Inline error on every listed field |
| postgrest · `INVALID_OPENING_DATE` | `validation(code, fields:[opening_date])` | Inline error on the date |
| postgrest · `RECIPIENT_IS_OWNER` | `validation(code, fields:[recipient_email])` | "That's your own email. Choose 'Myself' instead." |
| postgrest · `23514` check violation | `validation(CHECK_VIOLATION, fields:[column])` | Inline error on that field; if the constraint name doesn't match the convention, `fields:[]` and a form-level error |
| postgrest · `NOT_DRAFT`, or a 0-row write or `42501` write re-checked as Sealed | `notDraft` | "This capsule is already sealed and can't be changed." then Capsule Details (Locked view); unsaved edits are dropped |
| postgrest · `CAPSULE_NOT_FOUND`, `NOT_FOUND`, `42501` on a read, empty single-row read, 0-row or `42501` write re-checked as missing | `notFound` | "Capsule not found" |
| postgrest · `PHOTO_LIMIT_REACHED` | `fileRejected(limitReached)` | "Limit of 30 photos reached" |
| storage · 413 / 415 / 400 | `fileRejected(tooLarge / wrongType / invalid)` | "Larger than 10 MB" / "Not JPG, PNG or WebP" / reason per file |
| function · `VALIDATION` | `validation(code, fields)` | Inline errors in the AI form |
| function · `AI_LIMIT_REACHED` | `aiLimitReached` | "Daily AI limit reached – it resets at midnight. You can still write your message yourself" |
| function · `AI_UNAVAILABLE` | `aiUnavailable` | "AI is unavailable right now" + manual writing |
| function · `delete-capsule` 403 | `notFound` | "Capsule not found" |
| function · `CONFIRMATION_REQUIRED` | `unknown` | Generic error; nothing deleted |
| auth · `email_not_confirmed` | `authEmailNotVerified` | "Please verify your email first. Check your inbox for the link." |
| auth · `invalid_credentials` | `authInvalidCredentials` | "Email or password is incorrect." |
| auth · `otp_expired`, `flow_state_expired` | `authLinkExpired` | "This reset link has expired. Request a new one." + link to Forgot password |
| auth · `over_request_rate_limit` | `authRateLimited` | "Too many attempts. Wait a few minutes and try again." |
| auth · `over_email_send_rate_limit` | `authRateLimited` | "Too many emails sent. Wait a few minutes before asking again." |
| auth · `weak_password` | `validation(fields:[password])` | "Use at least 8 characters, with a letter and a number." |
| auth · `same_password` | `validation(fields:[password])` | "Choose a password different from your current one." |
| auth · `session_expired`, `refresh_token_not_found`; 401 after refresh fails | `sessionExpired` | Back to Log in |
| network · no connection | `offline` | Retry banner; unsaved draft text kept |
| anything else | `unknown` | "Something went wrong. Please try again." + Retry; scrubbed Sentry report |

**`MISSING_FIELDS` detail names:** `title`, `message`, `category`, `custom_label`, `cover`, `recipient`, `opening_date`.

**0-row and refused writes:** an update that changes no row, or a write refused by RLS (`42501`), is not a success. The repository re-reads the Capsule: Sealed → `notDraft`, missing or hidden → `notFound`.

**Constraint naming:** every check constraint is named `ck_<table>__<column>__<rule>` (e.g. `ck_capsules__title__max_len`). The repository reads the name from the `23514` message to find the field.

**Project-added codes** (not in TPRD §8; raised with the ADR-0005 pattern):
- `NOT_DRAFT` is also raised by the `capsules_immutable` trigger, so editing and sealing from a stale tab give the same code.
- `PHOTO_LIMIT_REACHED` is raised by the `photos_limit` trigger.

### Feature modules
`auth`/`profile` (M-01) · `capsule_editor` (M-02) · `ai_assistant` (M-03) · `photos` (M-04) · `capsule_details` (M-02, M-05) · `notifications` (M-06) · `timeline` (M-07) · `core` (theme, shared components, routing, errors, server-time offset, error reporting) (TPRD §3).

### Schema
Tables `profiles`, `capsules`, `capsule_recipients` (1:1 with capsule), `messages`, `photos`, `ai_usage`, `notifications`. Enums `capsule_status {draft, sealed}`, `capsule_category`, `message_tone`, `notification_type {sealed, reminder_7d, reminder_1d, unlocked}`, `ai_usage_status {reserved, used, released}`. Every table has `id` (uuid, `gen_random_uuid()`) and `created_at`; editable tables add `updated_at`. Column rules, the seal check constraint and the indexes are as in TPRD §5. That table is the schema contract.

### Access matrix
As in TPRD §6.3. Read: `is_capsule_member` for capsule metadata and covers, `can_read_content` for Messages and Photos. Write: Owner on Drafts only, through permitted columns. Recipients never write.

### Service contracts
Request, success and error shapes for every RPC, Edge Function and view are defined once, in TPRD §8. Which calls need a JWT is in the requirement "Edge Function authentication".

### Test-only time helper
A SQL helper moves `unlock_at` into the past and runs the jobs. It bypasses `capsules_immutable`, lives outside the migrations folder, and is installed only in local and staging (TPRD §11, ADR-0003).

### Email flow tests
Locally, tests use Mailpit through its API. Staging uses pre-verified users made through the Admin API, plus one smoke test that unverified login is refused. A manual real-inbox check runs before each release (D-14).

---

## Unresolved decisions, gaps and conflicts

The sources do not settle these. **Do not guess. Resolve each before the ticket that needs it.**

### What still blocks which module

Checked 29 Nov 2026. Decide each item before its module's first ticket starts.

| Module | Open items that block it |
|---|---|
| 00 Foundation | None (O-4 and O-5 are decided inside ticket #1) |
| 01 Auth and Profile | None |
| 02 Capsule Creation | None |
| 03 AI Messages | None (O-2 blocks release only) |
| 04 Photos | None |
| 05 Scheduling and Unlock | None |
| 06 Notifications | None |
| 07 Timeline | None |
| Not blocking code | C-3 (stale Downloads copy), C-4 (GLOSSARY cover wording), O-1, O-2 (block release only), O-3 (blocks production setup only) |

Error findings A1–A8 from the final audit are resolved in Decisions › Error mapping.

### Open items carried from TPRD §13

| # | Item | Blocks | Owner |
|---|---|---|---|
| O-1 | Confirm the strict reading of NFR-03 (every screen < 3 s, including the first cold visit) with the PRD approver | Release | Product |
| O-2 | *Deferred 30 Nov 2026: `OPENAI_MODEL` is an env setting, so M-03 can be built; the exact model and pricing are chosen before release.* | Release | Tech lead |
| O-3 | Which free uptime monitor to use | Production setup | Tech lead |
| O-4 | *Resolved 30 Nov 2026: class-based `Notifier` / `AsyncNotifier`, no code generation. See Decisions › Code structure.* | — | — |
| O-5 | *Resolved 30 Nov 2026: a local Postgres (Postgres.app, or `backend/docker-compose.yml` with Postgres + Mailpit); a Postgres service container in CI. Tests read `DATABASE_URL`.* | — | — |

### Conflicts between sources

| # | Conflict | Where | Needed |
|---|---|---|---|
| C-1 | *Resolved 29 Nov 2026: all 28 decisions (D-01 – D-28) are approved; TPRD line 9 "D-01 … D-23" is a stale header.* | — | — |
| C-2 | *Closed: the Requirement PRD is treated as approved, and the precedence above applies.* | — | — |
| C-3 | `~/Downloads/TimeCapsule_Technical_PRD.md` (26 Nov) differs from the repo's v1.3 | Two files | Retire or replace the Downloads copy so nobody builds from it |
| C-4 | The Glossary defines a Capsule as "one Message and optional Photos" and does not mention a cover. FR-02 and `seal_capsule` require a cover to seal | GLOSSARY vs FR-02 / TPRD §7.2 | Decide whether to add the cover to the Glossary entry |
| C-5 | *Closed: the Req PRD sets scope, so "log out" is in (requirement "Editable profile").* | — | — |
| C-6 | *Resolved 30 Nov 2026: the approver accepts counting only successful Generations (D-07, D-08); BR-07's "20 requests" reads as 20 successful Generations.* | — | — |

### Missing details

| # | Gap | Affects |
|---|---|---|
| G-1 | *Resolved 29 Nov 2026: no account deletion in the MVP; see requirement "User deletion is blocked while linked to Capsules".* | — |
| G-2 | *Resolved 30 Nov 2026: the allowance day follows the current Home Time Zone; a zone change may give a few extra Generations that day, accepted (cost stays capped).* | — |
| G-3 | *Resolved 30 Nov 2026: only the Recipient's first view sets `first_opened_at`; an Owner viewing a Capsule addressed to someone else never sets it (Self-addressed: the Owner is the Recipient).* | — |
| G-4 | *Resolved 30 Nov 2026: text is "Hi {recipientName}, I've sealed a TimeCapsule message for you. It will open on a date I picked. To read it when it opens, sign up with this email: {recipientEmail}" then the link `{appOrigin}/signup` and "— {ownerName}". The app origin comes from the running app, not config.* | — |
| G-5 | *Resolved 30 Nov 2026: cursor paging, 20 per page, newest first, loaded on scroll; no "mark all read" in the MVP.* | — |
| G-6 | *Resolved 29 Nov 2026: Recipient is optional in a Draft and required to seal; see requirement "Recipient is optional until sealing".* | — |
| G-7 | *Resolved 30 Nov 2026: Locked view shows the Recipient's name only to a Linked Recipient; the Owner sees name and email.* | — |
| G-8 | *Resolved 29 Nov 2026: see requirement "Avatar storage".* | — |
| G-9 | *Closed: TPRD §7.7 itself defines Upcoming as `unlock_at − now() ≤ 30 days`.* | — |
| G-10 | *Resolved 29 Nov 2026: keep TPRD order, safe to retry. See requirement "Permanent delete of a Sealed Capsule".* | — |
| G-11 | *Resolved from TPRD §4 and §8: see requirement "Edge Function authentication".* | — |
| G-12 | *Resolved 29 Nov 2026: see requirement "Author and uploader are the caller".* | — |
| G-13 | *Resolved 29 Nov 2026: see Decisions › Code structure.* | — |
| G-14 | *Resolved 29 Nov 2026: see Decisions › Code structure and ADR-0005.* | — |
