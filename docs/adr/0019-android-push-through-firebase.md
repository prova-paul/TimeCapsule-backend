# Android push through Firebase Cloud Messaging

The owner asked for phone notifications from the server (6 Dec 2026): a Capsule sealed for you, and the 7-day and 1-day reminders, reached the phone only when the app was opened. ADR-0018 schedules alerts on the phone itself, which covers the Unlock Moment but not news the phone has not fetched yet.

Decided:
- **Firebase Cloud Messaging, Android only.** Firebase project `timecapsule-dc9e1` (free Spark plan, no card). iPhone push needs the paid Apple Developer account, so iPhone and web keep the in-app bell (and iPhone its local unlock alerts).
- **Which Notifications are pushed**: `sealed`, `reminder_7d`, `reminder_1d`. `unlocked` is not: the phone already alerts at the Unlock Moment (ADR-0018), and a push would show it twice. Pushes carry the Capsule title and Opening Date only, never content (same rule as the bell).
- **Server**: `device_tokens` (token → account; the last account to sign in on a phone owns its token). `POST /notifications/devices {token}` after sign-in, `DELETE /notifications/devices/:token` before log out. The `send-pushes` job runs every minute: it marks every new Notification `pushed_at` (before sending, so a crash skips rather than repeats), pushes the eligible ones, and forgets tokens Firebase calls dead. The migration marks old Notifications pushed, so a deploy sends no backlog.
- **Credentials**: the Firebase service-account JSON is a Render secret file named by `GOOGLE_APPLICATION_CREDENTIALS`; never committed. Without it the job only marks rows and nothing is sent. `android/app/google-services.json` is committed (it identifies the app; it grants no server access).
- **App**: `core/notifications/phone_push.dart`; tapping a push opens that Capsule (`/capsules/<id>`). Pushes arrive on the `capsule-news` channel ("Capsule news"); any Firebase failure leaves the app working without push.

Accepted limits: while the free Render service sleeps the job does not run, so a push can arrive minutes late; heavy battery savers (Realme, Xiaomi) can hold pushes for an app swiped away until it is opened again; a phone that never signed in since this release gets nothing.
