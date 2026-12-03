# TimeCapsule MVP: UI/UX Page Description

Describes the Flutter web app **as built** on branch `feat/1-walking-skeleton` (30 Nov 2026). It covers tickets #1, #3, #4, #6–#13, #20, #23 and #24. Every statement comes from `frontend/lib/`. Planned screens that have no code yet are listed separately in § 9 and are not described as if they exist.

A proposed redesign of these pages (pending approval) is in [`design/redesign-design-system.md`](design/redesign-design-system.md). This document still describes the app as built.

Vocabulary follows `GLOSSARY.md` (Capsule, Draft, Sealed, Owner, Recipient, Opening Date, Home Time Zone).

---

## 1. Complete page list

| # | Page | Route | Access | Source |
|---|---|---|---|---|
| 1 | Landing | `/` | Public (signed-in users redirected) | `features/auth/presentation/landing_screen.dart` |
| 2 | Sign up ("Create your account") | `/sign-up` | Public (signed-in users redirected) | `sign_up_screen.dart` |
| 3 | Check your email | `/check-email` | Public | `check_email_screen.dart` |
| 4 | Verify your email | `/verify?token=…` | Public | `verify_screen.dart` |
| 5 | Log in | `/login` | Public (signed-in users redirected) | `login_screen.dart` |
| 6 | Forgot password | `/forgot-password` | Public | `forgot_password_screen.dart` |
| 7 | Reset password | `/reset-password?token=…` | Public | `reset_password_screen.dart` |
| 8 | Loading (session check) | `/loading?from=…` | Internal | `core/routing/app_router.dart` |
| 9 | Profile settings (current signed-in home) | `/settings` | Signed in | `features/profile/presentation/profile_settings_screen.dart` |
| 10 | Notifications | `/notifications` | Signed in | `features/notifications/presentation/notifications_screen.dart` |
| 11 | Capsule editor: New capsule | `/capsules/new` | Signed in | `features/capsule_editor/presentation/editor_screen.dart` |
| 12 | Capsule editor: Edit draft / Sealed view | `/capsules/:id/edit` | Signed in, Owner only | same file |
| 13 | Write with AI | `/ai-assistant` | Signed in (pushed by the editor) | `features/ai_assistant/presentation/assistant_screen.dart` |

App-wide overlays (no route of their own): **Time zone mismatch banner**, **Confirm dialog**, **Time zone picker dialog**, **Date picker**, **browser file chooser**.

---

## 2. Navigation structure

```
Public                                     Signed in (shell: top bar with bell and profile icon)
──────                                     ─────────────────────────────────────────────────────
/ Landing ──Sign up──▶ /sign-up            /settings  Profile settings  ◀── signed-in home
   │                     │ submit ok          │ "New capsule" ──▶ /capsules/new
   └──Log in──▶ /login   ▼                    │ "Log out" ──▶ session ends ──▶ /login
               ▲  │   /check-email            │
               │  │      └─Go to Log in─▶ /login
               │  ├─Forgot password?─▶ /forgot-password ─Back to Log in─▶ /login
               │  └─Create an account─▶ /sign-up
               │
  emailed link /verify?token ──Go to Log in──▶ /login
  emailed link /reset-password?token ──done──▶ /login   (expired ──▶ /forgot-password)

Top bar (every shell page): bell ──▶ /notifications     person icon ──▶ /settings

/capsules/new ──first save──▶ URL replaced by /capsules/:id/edit
/capsules/:id/edit ──"Write with AI"──▶ push /ai-assistant ──pop with text or null──▶ editor
/capsules/:id/edit ──"Delete draft" (confirmed)──▶ /  ──▶ redirect /settings
/capsules/:id/edit (sealed view) ──"Done"──▶ /  ──▶ redirect /settings
/notifications ──tap item──▶ /capsules/:capsuleId/edit
```

### Redirect rules (`app_router.dart`)

- While the session is still loading (refresh-cookie check on app start): public paths render at once; any private path goes to `/loading?from=<original URL>`.
- On `/loading`: signed in → back to `from` (or `/settings`); signed out → `/login`.
- Signed out on a private path → `/login`.
- Signed in on `/`, `/login` or `/sign-up` → `/settings`.
- Path URLs, not `#` URLs (`usePathUrlStrategy`), so emailed links open their screen.
- The router listens to the session, so logging out or a failed refresh sends the user to `/login` at once.

### Shell

`/settings`, `/notifications`, `/capsules/new` and `/capsules/:id/edit` share one `Scaffold` with an `AppBar`:

- Title text "TimeCapsule" (not a link).
- **Notification bell**: badge with unread count, hidden at 0. Screen-reader label "Notifications, N unread". Goes to `/notifications`.
- **Profile icon** (tooltip "Profile settings"): goes to `/settings`.

`/ai-assistant` is **outside** the shell. It has no top bar and no back arrow. You leave it with its own buttons.

There is no side menu, bottom tab bar, breadcrumb or Timeline link yet.

---

## 3. User roles and page access

| Role (GLOSSARY) | What the code gives them today |
|---|---|
| **Visitor** (signed out) | Pages 1–7. Any private URL goes to Log in. |
| **Unverified user** | Same as Visitor. Log in shows "Please verify your email first. Check your inbox for the link." |
| **Owner** (signed-in user, for their own Capsules) | All shell pages and Write with AI. Creates, edits, seals and deletes their own Drafts. Opens their own Sealed Capsules (sealed view). |
| **Recipient** (signed-in user a Capsule is addressed to) | Gets bell notifications for Capsules sealed for them. **Cannot open the Capsule yet**: tapping the notification opens `/capsules/:id/edit`, and the API returns only the Owner's Capsules, so the Recipient sees "Capsule not found". This waits for Capsule Details (#16) and Unlock (#17). |

The app has one role per account. Owner and Recipient are relations to a Capsule, not account types.

---

## 4. Reusable components

### Layout and feedback

| Component | File | Used by | Behaviour |
|---|---|---|---|
| `AuthLayout` | `features/auth/presentation/auth_layout.dart` | Pages 2–7 | Centred column, max width **420 px**, 16 px padding, scrolls. The title is a semantic header (`headlineMedium`). |
| `ErrorText` | same file | Pages 2, 4–7 | Error colour text in a **live region**, so screen readers announce it. |
| Signed-in shell | `core/routing/app_router.dart` | Pages 9–12 | Top bar with bell and profile icon (§ 2). |
| Time zone mismatch banner (`TimeZonePrompt`) | `features/profile/presentation/time_zone_prompt.dart` | Wraps the whole app (`main.dart`) | See § 5.14. |

### Shared widgets (`core/widgets/`)

| Widget | Used on a page today? | Behaviour |
|---|---|---|
| `showConfirmDialog` | Yes: Seal and Delete in the editor | `AlertDialog` with title, message, **Cancel** (text button) and a confirm button. `destructive: true` uses the red destructive style. Returns true only on confirm. Dismissing counts as Cancel. |
| `CharacterCounter` | Yes: title, Custom Label, Message, Full name, AI description | Hidden below **80 %** of the limit. Shows `n / max` from 80 %, in error colour at the limit. |
| `CoverPlaceholder` | Yes: editor cover and photo thumbnails, error fallback | Blush-pink box with an image icon (hidden from screen readers). |
| `CapsuleCard` | **No** (built for the Timeline, #14) | 16:9 cover (or placeholder), status badge, optional countdown, plain-text title, metadata line. Rounded 16 px card with shadow, whole card tappable. |
| `StatusBadge` / `BadgeStatus` | **No** (only inside `CapsuleCard`) | Pill with icon **and** text, never colour alone: Draft (pencil, blush, bordered), Sealed (lock, plum), Upcoming (hourglass, peach), Unlocked (open lock, rose). |
| `Countdown` / `countdownText` | **No** | "Opens in 2d 3h 4m" when a day or more is left, else "1h 2m 3s", "4m 5s", "6s". Display only; no ticking source yet. |

### Theme tokens (`core/theme/app_theme.dart`, `breakpoints.dart`)

- **Colours**: Dusty Rose `#D98FA5` (primary), Blush Pink `#F8E9ED` (secondary), Warm Ivory `#FFF9F6` (page background), Deep Plum `#493044` (text), Muted Peach `#E8C7B9` (accent), white surfaces. Error, success and warning each have a colour, a container and an "on" colour. Text on Dusty Rose is never white (D-24).
- **Type**: Lora (serif) for display, headline and title; Inter (sans) for body and label. Message text style is Lora 18/30. Both fonts are bundled (Latin subsets); nothing loads from Google Fonts.
- **Spacing**: 4, 8, 12, 16, 24, 32, 48, 64. **Radius**: card 16, control 12, dialog 24.
- **Sizes**: tap target 48 px minimum, reading width **680 px**, max content width 1280 px, cover aspect **16:9**.
- **Buttons**: `FilledButton` = Dusty Rose primary. `AppButtonStyles.secondary` = blush filled. `AppButtonStyles.destructive` = red, used only in delete confirmations. `TextButton` = plum-rose text, underlined on hover and focus.
- **Inputs**: filled white, 12 px rounded outline, 2 px plum-rose border on focus, 2 px red border on error, minimum height 48 px.
- **Focus**: visible 2 px focus ring on buttons.
- **Breakpoints**: `< 600` one column, `600–1023` two, `1024–1279` three, `≥ 1280` four. Screen padding 16 / 24 / 32. These are defined but **no current page uses them**; they exist for the Timeline grid.
- **Motion tokens**: 150 ms and 250 ms. No custom animation is used yet.

---

## 5. Page descriptions

### 5.1 Landing (`/`)

1. **Purpose**: entry point for signed-out visitors.
2. **Sections**: app name "TimeCapsule" (semantic header, `displaySmall`), centred.
3. **Actions**: **Sign up** (filled) → `/sign-up`. **Log in** (text) → `/login`.
4. **Forms**: none.
5. **Modals**: none.
6. **States**: static. A signed-in user never sees it (redirected to `/settings`).
7. **Workflow**: choose Sign up or Log in.
8. **Layout**: centred column, 16 px padding, scrolls when short. Same on every width.
9. **Data**: none.
10. **Connects to**: Sign up, Log in.

### 5.2 Sign up: "Create your account" (`/sign-up`)

1. **Purpose**: create an account.
2. **Sections**: header, form, error line, buttons (`AuthLayout`).
3. **Actions**: **Sign up** (filled; disabled while sending). **I already have an account** (text) → `/login`.
4. **Form fields**:
   - **Full name**: required ("Enter your name."), max 80 (built-in counter), autofill name.
   - **Email**: must match `something@something.something` ("Enter a valid email."), autofill email.
   - **Password**: hidden, at least 8 characters with a letter and a number ("Use at least 8 characters, with a letter and a number."), autofill new password.
   - **Hidden**: the browser's IANA time zone is sent as the Home Time Zone.
5. **Modals**: none.
6. **States**: field errors show under each field on submit. Server errors show in `ErrorText` (for example rate limit "Too many attempts. Wait a few minutes and try again.", offline, unknown). On success the app goes to `/check-email`. Signing up again with an existing email also reaches Check your email (the API resends; nothing reveals that the account exists).
7. **Workflow**: fill → Sign up → Check your email → open emailed link → Verify → Log in.
8. **Layout**: `AuthLayout` (max 420 px, centred).
9. **Data**: none loaded.
10. **Connects to**: Check your email, Log in.

### 5.3 Check your email (`/check-email`)

1. **Purpose**: tell the user to verify.
2. **Sections**: header, text "We sent you a link to verify your email. It works for 24 hours. Open it, then log in."
3. **Actions**: **Go to Log in** (text) → `/login`.
4–5. No form, no modal.
6. **States**: static. There is no "resend" button.
7–8. `AuthLayout`.
9. **Data**: none (the email address is not shown).
10. **Connects to**: Log in.

### 5.4 Verify your email (`/verify?token=…`)

1. **Purpose**: confirm the email from the emailed link.
2. **Sections**: header, status area, button.
3. **Actions**: **Go to Log in** (filled, always visible) → `/login`.
4–5. No form, no modal.
6. **States** (the token is sent when the page opens):
   - Loading: spinner.
   - Success: "Your email is verified. You can log in now."
   - Expired or used link: "This link has expired. Sign up again to get a new one."
   - Other error: the shared error text (offline, unknown).
7. **Workflow**: open link → wait → Log in.
8. `AuthLayout`.
9. **Data**: `token` query parameter (empty string if missing).
10. **Connects to**: Log in.

### 5.5 Log in (`/login`)

1. **Purpose**: start a session.
2. **Sections**: header, two fields, error line, three buttons.
3. **Actions**:
   - **Log in** (filled; disabled while sending). Enter in the password field also submits.
   - **Forgot password?** → `/forgot-password`.
   - **Create an account** → `/sign-up`.
4. **Form fields**: **Email** (trimmed, autofill email), **Password** (hidden, autofill password). There is no client-side validation; the server decides.
5. **Modals**: none.
6. **States**:
   - Errors in `ErrorText`: "Email or password is incorrect." · "Please verify your email first. Check your inbox for the link." · "Too many attempts. Wait a few minutes and try again." · offline · unknown.
   - Success: the session starts and the router moves to `/settings`, or back to the private page the user first asked for.
7. **Workflow**: email + password → Log in → signed-in home.
8. `AuthLayout`.
9. **Data**: none loaded.
10. **Connects to**: Forgot password, Sign up, Profile settings (on success).

### 5.6 Forgot password (`/forgot-password`)

1. **Purpose**: request a reset link.
2. **Sections**: header, form or sent message, back button.
3. **Actions**: **Send reset link** (filled; disabled while sending). **Back to Log in** (text, always shown) → `/login`.
4. **Form fields**: **Email** (trimmed, autofill email). No client-side check.
5. **Modals**: none.
6. **States**:
   - Error: `ErrorText` (rate limit, offline, unknown).
   - Success: the form is replaced by "If an account exists for that email, we sent a link to reset your password. It works for 1 hour." The same text shows whether or not the account exists.
7. **Workflow**: email → Send → open emailed link → Reset password.
8. `AuthLayout`.
9. **Data**: none.
10. **Connects to**: Log in, Reset password (by email).

### 5.7 Reset password (`/reset-password?token=…`)

1. **Purpose**: set a new password from the emailed link.
2. **Sections**: header, form, error line, buttons. After success, a done message.
3. **Actions**:
   - **Set new password** (filled; disabled while sending).
   - **Forgot password** (text), shown **only** when the link has expired → `/forgot-password`.
   - Done state: **Go to Log in** (filled) → `/login`.
4. **Form fields**: **New password** (hidden, autofill new password, same strength rule as Sign up).
5. **Modals**: none.
6. **States**:
   - Weak password: field error.
   - Expired link: "This reset link has expired. Request a new one." plus the Forgot password button.
   - Same as the current password: "Choose a password different from your current one."
   - Success: "Your password is changed. Log in with your new password." Resetting signs out every other session (server side).
7. **Workflow**: new password → Set → Log in.
8. `AuthLayout`.
9. **Data**: `token` query parameter.
10. **Connects to**: Log in, Forgot password.

### 5.8 Loading (`/loading`)

A blank scaffold with a centred spinner. It shows only while the app checks the refresh cookie for a private URL, then the router moves on (§ 2). There are no actions.

### 5.9 Profile settings (`/settings`), the signed-in home for now

1. **Purpose**: manage the account. It is the signed-in home until the Timeline (#14) exists (`_signedInHome = '/settings'`, marked as a shortcut in code).
2. **Sections**, top to bottom, in one column:
   1. Header "Profile settings".
   2. **New capsule** text button (a temporary entry point, marked as a shortcut).
   3. **Profile form**: avatar row, email, full name, reminders switch, home time zone, status line, Save changes.
   4. **Change password form**.
   5. **Log out** text button.
3. **Actions**:
   - **New capsule** → `/capsules/new`.
   - **Change photo** → browser file chooser (one image) → upload.
   - **Reminders** switch (saved only with Save changes).
   - **Home time zone** row (search icon) → time zone picker dialog.
   - **Save changes** (filled; disabled while saving).
   - **Change password** (secondary filled; disabled while sending).
   - **Log out** → ends the session → router goes to `/login`.
4. **Form fields**:
   - **Avatar**: circle with the image, or the first letter of the name if there is none or the URL fails. JPG, PNG or WebP only, 10 MB maximum, checked before upload.
   - **Email**: read-only text; it cannot be changed in the MVP.
   - **Full name**: required ("Enter your name."), max 80, counter from 64.
   - **Reminders**: on/off, subtitle "In-app reminders 7 days and 1 day before a capsule opens".
   - **Home time zone**: shows the IANA name, chosen from the picker.
   - **Change password**: **Current password**, **New password** (both hidden). The new one is checked for strength locally first.
5. **Modals**: **Time zone picker** (§ 6.2).
6. **States**:
   - Profile loading: spinner in place of the profile form. The password form and Log out still show.
   - Profile load error: the error text in place of the form.
   - Profile form status line (live region): "Saved.", "Enter your name.", the avatar rejection ("Not JPG, PNG or WebP", "Larger than 10 MB") or a server error.
   - Password status line (live region): "Password changed." · weak password · "Choose a password different from your current one." · a wrong current password shows "Email or password is incorrect." (the API reuses `INVALID_CREDENTIALS`). On success the server signs out every other session and this device gets a new token, so the user stays signed in.
   - No success toast or snackbar; feedback is inline text only.
7. **Workflows**: edit name, reminders or zone → Save changes · Change photo → pick → shown at once · change password · log out.
8. **Layout**: one column, max **680 px**, centred, 16 px padding, scrolls. No change between mobile and desktop besides width.
9. **Data**: `GET /profile` (full name, email, home time zone, reminders, 1-hour avatar URL). `GET /time-zones` when the picker opens.
10. **Connects to**: New capsule, Log in (after Log out), the top bar.

### 5.10 Notifications (`/notifications`)

1. **Purpose**: list in-app notifications.
2. **Sections**: header "Notifications", list, Load more.
3. **Actions**:
   - **Tap an item**: marks it read (if unread), refreshes the bell count, then goes to `/capsules/:capsuleId/edit` (a temporary target until Capsule Details, #16).
   - **Load more** (shown only when there is a next page).
4. **Forms**: none.
5. **Modals**: none.
6. **States**:
   - Loading: centred spinner.
   - Error: centred error text.
   - Empty: "No notifications yet."
   - Unread items: active bell icon and bold title. Read items: outline bell icon and normal weight.
   - Opening the page refreshes the unread count.
   - Load more has no spinner of its own and no error display.
7. **Workflow**: bell → list → tap → Capsule (the Owner sees the editor or the sealed view; a Recipient sees "Capsule not found" today, see § 3).
8. **Layout**: a full-width `ListView` with 16 px padding. There is **no** max width, unlike the other shell pages.
9. **Data per item**: type label ("Capsule sealed for you", "Opens in 7 days", "Opens tomorrow", "Capsule unlocked"), Capsule title (or "Untitled capsule"), Opening Date as a full date (trailing), read flag. 20 per page, newest first. There is never Message content.
10. **Connects to**: the Capsule editor.

### 5.11 Capsule editor: New capsule (`/capsules/new`) and Edit draft (`/capsules/:id/edit`)

1. **Purpose**: create and edit a Draft, then seal it.
2. **Sections**, top to bottom, in one column:
   1. Header: "New capsule" before the first save, "Edit draft" after.
   2. **Cover**: 16:9 rounded image (or placeholder), upload progress bar, cover error line, **Add cover** / **Replace cover**.
   3. **Offline banner** or general error line.
   4. **Title**.
   5. **Category** chips: Personal, Celebration, Relationship, Other. Tapping the selected chip clears it.
   6. **Custom label** (only when Other is chosen).
   7. **Message** (8 lines minimum, grows).
   8. **Write with AI** text button.
   9. **Photos** section: "Photos (n / 30)", the upload list, a row per Photo, **Add photos**.
   10. **Opening date**: the chosen full date and **Choose opening date** / **Change date**.
   11. **Recipient** chips: **Not yet**, **Myself**, **Someone else**. Someone else shows **Recipient name** and **Recipient email**.
   12. **Action row**: **Save draft** (filled), **Seal capsule** (secondary filled), **Delete draft** (text). Seal and Delete show only once the Draft is saved.
3. **Actions and their rules**:
   - **Save draft**: saves the fields, then the Recipient, then changed Photo captions and descriptions. The first save turns `/capsules/new` into `/capsules/:id/edit` (`replace`, so a reload opens the Draft). Disabled while saving.
   - **Add cover / Replace cover**: one image. The type and size are checked first; a new Draft is saved first. Shows a progress bar; disabled while uploading.
   - **Add photos**: several images. Each file is checked first; slots beyond 30 get "Limit of 30 photos reached". Up to 3 upload at once, each with its own progress bar. A failed file keeps its reason next to its name. Disabled at 30. A new Draft is saved first.
   - **Write with AI**: pushes `/ai-assistant`. A returned text replaces the Message and marks it AI-assisted on the next save.
   - **Choose opening date**: Material date picker from **tomorrow** to **10 years ahead**. The server re-checks against "today" in the Home Time Zone.
   - **Seal capsule**: saves first; if that fails, it stops. Then a confirm dialog "Seal this capsule?" with "You won't be able to change it after sealing." For Someone else it adds "TimeCapsule won't contact {email}. Make sure they know." Confirm label **Seal**. On success the page switches to the sealed view.
   - **Delete draft**: a destructive confirm dialog "Delete this draft?" with "The draft and everything in it will be gone for good." Confirm label **Delete** (red). On success → `/` → redirect `/settings`.
4. **Form fields and limits**:
   - **Title**: max 80, counter from 64.
   - **Category**: one of four, optional for a Draft.
   - **Custom label**: max 30, only with Other.
   - **Message**: max 10,000, counter from 8,000.
   - **Photo caption**: max 150. **Photo description**: max 500, multi-line.
   - **Opening date**: a date only (no time).
   - **Recipient name**: max 80, required for Someone else ("Enter a name.").
   - **Recipient email**: valid email required for Someone else ("Enter a valid email."). The Owner's own email gives "That's your own email. Choose 'Myself' instead."
   - Every field is optional for a **Draft**; all are required to **seal** except Photos.
5. **Modals**: Seal confirm, Delete confirm, date picker, file chooser, and the AI page (full screen, pushed).
6. **States**:
   - Loading an existing Draft: centred spinner. Load error: centred error text (for example "Capsule not found" for a Capsule that isn't yours or doesn't exist).
   - **Offline** on save: a warning banner "You're offline. Your text is kept here; try again when you're back." with **Retry**. Typed text is never cleared.
   - **Missing fields on seal**: "Required to seal." under title or message, "Add a cover to seal.", "Choose a category to seal.", "Choose a recipient to seal." The Custom Label shows "Required to seal." too.
   - **Invalid opening date**: "Choose a date from tomorrow up to 10 years ahead."
   - **Field too long** (server): "Use at most N characters." under that field.
   - **Half-filled Recipient**: the rest of the Draft is saved; the Recipient stays unsaved with inline errors.
   - **Stale tab** (the Capsule was sealed elsewhere): a save or seal shows "This capsule is already sealed and can't be changed." and switches to the sealed view. Unsaved edits are dropped.
   - Upload progress (cover, each Photo), per-file reasons, live-region error lines.
   - Success feedback is the URL change and the header change from "New capsule" to "Edit draft". There is no "Saved" message.
7. **Workflow**: New capsule → write → Save draft → add cover and Photos → choose date and Recipient → Seal capsule → confirm → sealed view.
8. **Layout**: one column, max **680 px**, centred, 16 px padding, scrolls. Chip rows and the action row wrap on narrow screens. Photo rows are a 64 px thumbnail plus caption and description side by side at every width.
9. **Data**: the Capsule (id, status, title, Category, Custom Label, Message, Recipient, 1-hour cover URL, Opening Date, Photos with 1-hour URLs, captions and descriptions). A just-uploaded Photo shows from local bytes until the next load.
10. **Connects to**: Write with AI, Profile settings (after Delete or Done), the top bar.

### 5.12 Capsule editor: sealed view (same routes, when the Capsule is sealed)

1. **Purpose**: a temporary read-only end state after sealing, until Capsule Details (#16). Marked as a shortcut in code.
2. **Sections**: title as a header; the stale-tab notice when that applies; "This capsule is sealed. It opens on {full date}." (or "This capsule is sealed." with no date).
3. **Actions**: **Done** (text) → `/` → redirect `/settings`.
4–5. No form, no modal; no edit controls at all.
6. **States**: shown after a successful seal, on opening a sealed Capsule's edit URL, or after `NOT_DRAFT`.
7–8. Same column layout as the editor.
9. **Data**: title and Opening Date. No Message, Photos, countdown or badge.
10. **Connects to**: Profile settings.

### 5.13 Write with AI (`/ai-assistant`)

1. **Purpose**: suggest a Message from a short description. Nothing is saved here.
2. **Sections**: header "Write with AI", description, Tone chips, two optional fields, progress bar, error line, suggestion box with remaining count, action row.
3. **Actions**:
   - Before a suggestion: **Generate** (filled; does nothing when the description is empty; disabled while loading).
   - After a suggestion: **Use this message** (filled) pops back with the text. **Regenerate** (text; disabled while loading).
   - Always: **Write it myself** (text) pops back with nothing.
   - The page has no top bar or back arrow (it is outside the shell). The browser's Back button also returns to the editor, with nothing filled.
4. **Form fields**:
   - **What do you want to say?**: required to generate, max 1,000, counter from 800, 3 lines minimum.
   - **Tone** chips: Emotional (default), Motivational, Friendly, Inspirational.
   - **Recipient (optional)**: max 100.
   - **Occasion (optional)**: max 100.
   - These inputs only go to the AI; the Draft's own content is never sent.
5. **Modals**: none (the page itself is pushed over the editor).
6. **States**:
   - Loading: linear progress bar.
   - Error (live region): "Daily AI limit reached – it resets at midnight. You can still write your message yourself" · "AI is unavailable right now" · offline · unknown.
   - Suggestion: shown in a blush box in the Message serif style, then "{n} left today".
   - Locally with no OpenAI key, the API returns a marked sample text (ADR-0013).
7. **Workflow**: editor → Write with AI → describe → Generate → (Regenerate) → Use this message → editor with the Message filled.
8. **Layout**: one column, max 680 px, centred, scrolls. No top bar.
9. **Data**: the generated text and `remainingToday` (20 per day).
10. **Connects to**: back to the editor only.

### 5.14 App-wide: time zone mismatch banner

1. **Purpose**: when the browser's time zone differs from the Home Time Zone, offer to update it.
2. **Section**: a warning-coloured bar above every page (including the AI page) with "Your device is in {zone}. Update your time zone?" in a live region.
3. **Actions**: **Not now** hides it for this app session (token refreshes don't bring it back). **Update** saves the device zone as the Home Time Zone and hides it. Only Capsules sealed afterwards use the new zone.
6. **States**: shown only when signed in and the zones differ.
8. **Layout**: full width; the text and buttons wrap on narrow screens; respects the top safe area.

---

## 6. Modals, dialogs and pickers

| # | Name | Opened from | Content | Result |
|---|---|---|---|---|
| 6.1 | **Confirm dialog** | Editor: Seal, Delete | Title, message, Cancel, confirm (destructive red for Delete) | Confirm runs the action; Cancel or tapping outside does nothing |
| 6.2 | **Time zone picker** | Profile settings: Home time zone row | Dialog max 480 × 560 px, an autofocused **Search time zones** field (spaces match `_`), a scrolling list of IANA zones | Tapping a zone fills the row; it is saved only with Save changes |
| 6.3 | **Date picker** | Editor: Opening date | Material date picker, tomorrow to +10 years | Fills the date |
| 6.4 | **File chooser** | Profile: Change photo (one); Editor: cover (one), Photos (many) | Browser native chooser | The type and size are checked after picking |

There are no drawers, bottom sheets, snackbars or toasts in use (a snackbar theme exists but nothing shows one).

---

## 7. Desktop and mobile behaviour (as built)

- **Every page is a single centred column.** Auth pages max 420 px. Profile, editor and AI max 680 px. Notifications is full width.
- Padding is a fixed 16 px on every page; the responsive padding and column helpers in `breakpoints.dart` are not used by any page yet.
- Chip rows, action rows and the time zone banner use `Wrap`, so they flow onto more lines on phones.
- Tap targets are at least 48 px (theme minimum). At 200 % text, card, badge and countdown are tested not to overflow at 360 px (#4); the pages themselves are not tested at 200 %.
- The top bar is the same at all widths; there is no mobile menu.
- `SafeArea` is used on the auth pages, profile, editor, AI and banner.
- Playwright runs at 360, 768, 1280 and 1920 px widths (#4).

---

## 8. Important UI/UX requirements (from code, tests and spec)

- **Status is never colour alone**: badges pair an icon with text.
- **Accessibility**: page titles are semantic headers; errors and status lines are live regions; decorative icons are excluded from semantics; the bell has a spoken label with the count; the semantics tree is forced on for the web build; visible focus ring; contrast pairs are tested against WCAG ratios (`app_theme_test.dart`).
- **Error texts** come from one table (`messageFor` in `core/errors/app_error.dart`, spec › Error mapping), mapped by API error **code**, never by message.
- **Never lose typed text**: a failed save keeps the form; offline shows a banner with Retry.
- **Privacy**: notifications show type, title and date only; the AI gets only its four inputs; Check your email and Forgot password never reveal whether an account exists.
- **Character counters** appear at 80 % of each limit.
- **Images**: JPG, PNG or WebP only, 10 MB maximum, checked before upload and again on the server; 30 Photos per Capsule; cover 16:9.
- **Opening Date**: tomorrow to 10 years ahead, as a calendar date in the Home Time Zone.
- **Seal is for good**: a confirm dialog first, and a warning that TimeCapsule won't contact someone else.
- **Cold load under 3 s** and only bundled fonts; the CSP allows only the app, API and file hosts.
- **Reduced motion** (pending, `progress.md`): the first animated screen must read `MediaQuery.disableAnimations`.
- **English only**, Latin glyphs (D-26).

---

## 9. Planned pages not built yet (no code; for redesign context only)

From the open tickets. These are **not** in the app today.

| Ticket | Page or feature | Today's stand-in |
|---|---|---|
| #5 | UI prototype: Timeline, card and Capsule Details (`ready-for-human`) | — |
| #14 | Timeline with Drafts (becomes the signed-in home, uses `CapsuleCard`, list/grid, sort, filter, 20 per page) | Profile settings is the home; "New capsule" button there |
| #15 | Sealed states on the Timeline | — |
| #16 | Capsule Details: Locked view and countdown | Editor sealed view; notifications open the editor |
| #17 | Unlock and read the Message | — (a Recipient cannot open a Capsule) |
| #18 | Delete a Sealed Capsule | — |
| #19 | Invite Message panel | — |
| #21 | Photo gallery after unlock | — |

---

## 10. Existing functionality that must not break during a redesign

Covered by 76 Flutter tests (`frontend/test/`) and Playwright (`frontend/e2e/tests/`). Keep these behaviours, texts and accessible names, or update the tests on purpose:

1. **Routing**: every route in § 1; the redirect rules in § 2; `/loading?from=` restoring the requested URL; path URLs for emailed `/verify` and `/reset-password` links; `/capsules/new` replaced by `/capsules/:id/edit` after the first save.
2. **Session**: the access token only in memory; a refresh on app start restores the session; one refresh at a time; a failed refresh → Log in; auth routes are not retried.
3. **Auth flows**: sign up with the browser time zone; verify (success, expired); the three login errors; forgot (no account leak); reset (weak, expired with the Forgot password link, success).
4. **Profile**: email not editable; rename and reminders saved; the searchable zone picker; password change texts; staying signed in after a password change; avatar upload and GIF rejection; the initial fallback.
5. **Time zone banner**: shown on a mismatch, Update saves, Not now stays dismissed, not shown when the zones match.
6. **Editor**: counter at 64/80; Category Other shows Custom Label; the server limit shows on its field; offline banner + Retry keeps text; delete only after confirm; "Capsule not found" for others' Capsules; Recipient chips and the half-filled Recipient rule; own-email text; cover placeholder → 16:9 cover; wrong type and > 10 MB refused before upload; the Photo batch (per-file reasons, 31st refused, at most 3 uploads at once, captions saved); date picker from tomorrow; MISSING_FIELDS markers; the no-contact warning; the sealed view with no edit controls; the stale-tab text.
7. **AI**: preview → Regenerate → Use this message fills the Message and marks it AI-assisted; leaving keeps the Message; the limit and unavailable texts keep manual writing possible.
8. **Notifications**: the bell count on open; list type, title and date; Load more; tapping an unread item marks it read, lowers the count and opens the Capsule.
9. **Design system**: no raw colours outside the theme (raw-colour scan test); contrast pairs; four goldens (badge, card, buttons and inputs in every state), rendered on Linux CI as the reference; 48 px targets; card, badge and countdown at 200 % text and 360 px; the HTML title "TimeCapsule".
10. **Web build**: cold load under 3 s at every tested width; bundled fonts work offline; HSTS and CSP headers (`web/_headers`).
