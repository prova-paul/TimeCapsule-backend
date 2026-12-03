# Rose & Midnight replaces the Soft Rose & Ivory design system

The owner's reference board asked for a warmer, more emotional look than TPRD §14 allows, so `docs/design/redesign-design-system.md` ("Rose & Midnight") replaces TPRD §14 as the visual source of truth. It changes presentation only: routes, API, data model and business rules stay as they are, and every board element that would need new product scope was dropped rather than built.

## Decided with this ADR (grilling, 30 Nov 2026)

| ID | Decision |
|---|---|
| C-06 | Splash shows only while the app loads; never padded; skipped under 400 ms |
| C-07 | No Features / Pricing / FAQ; the landing nav is "How it works" (anchor) and "Log in" |
| C-08 | No "Remember me"; the refresh cookie keeps its 30 days (ADR-0007) |
| C-09 | "Sign up again" link instead of a resend endpoint |
| C-10 | No confirm-password field; an eye toggle instead |
| C-11 | Photos only, no video |
| C-12 | No All / Unread tabs on Notifications in the MVP (the API cannot filter unread) |
| C-13 | Write with AI form unchanged (1,000-character description, free-text recipient and occasion) |
| C-14 | No "Capsules" tab; mobile nav is Timeline, Notifications, +, Profile |
| C-16 | First open of an Unlocked Capsule plays a 1.2 s night-to-dawn transition, then the letter card; skipped under reduced motion |
| C-17 | Write with AI stays a full page on every screen size |
| C-18 | Change password opens in a dialog from a button on Profile settings |
| C-21 | Imagery is original SVG illustration bundled with the app; no licensed photography in the MVP |
| C-22 | Notifications show type icons, no avatars |
| C-23 | Received cards show "From {name}" only when the name is already available; no Owner avatar (no API change) |
| C-24 | "Saved." shows as a toast, and the inline live-region text stays |


## Visual decisions that override TPRD §14

| ID | Decision |
|---|---|
| C-01 | Primary buttons are Rosewood `#CC3A6C` with a white label (4.78 : 1); the rule "no white on rose" is withdrawn |
| C-02 | Soft gradients on heroes, the auth panel, cover placeholders, night sections and primary buttons (`#CC3A6C` to `#B8325F`, white label ≥ 4.78 : 1) |
| C-03 | Midnight `#25234A` sections (splash, desktop side rail, Locked hero); the app stays light mode, not a dark theme |
| C-04 | Gentle loops only on the splash, the landing hero and the Locked hero; all off under reduced motion |
| C-05 | Lora Italic 400 is bundled for taglines, salutations and script lines |
| C-15 | Days : Hours : Mins tiles on Locked and the landing preview; cards keep the `2d 3h 4m` text |
| C-19 | The Timeline opens with the board's large hero banner; the greeting moves to the top bar and "Next to open" is dropped |
| C-20 | A Midnight side rail at ≥ 1024 px; top bar and bottom nav below that |
| C-25 | Original SVG flower sprays in corners, never behind text, hidden from assistive technology |

All 25 conflicts are decided; the design system document is now the source of truth for visuals.
