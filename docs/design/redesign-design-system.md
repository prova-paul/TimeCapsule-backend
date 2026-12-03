# TimeCapsule Redesign: "Rose & Midnight" Design System and Screen Specification

**Status:** ACCEPTED (30 Nov 2026, [ADR-0014](../adr/0014-rose-and-midnight-replaces-soft-rose-and-ivory.md)). Replaces TPRD §14 as the visual source of truth. All 25 points in [§ 10](#10-conflicts-and-decisions-awaiting-approval) are decided.
**Supersedes on approval:** Technical PRD §14 (Visual Design System – Soft Rose & Ivory) and PRD §8.1.
**Scope:** visual design, layout, interaction and motion only. Features, workflows, business rules (BR-01 – BR-07), API, database and the Flutter web + NestJS stack are unchanged.
**Inputs:** the owner's reference board (splash, landing, auth, dashboard, editor, AI, notifications, profile, mobile, locked and unlock screens), `docs/TimeCapsule_PRD.md`, `docs/TimeCapsule_Technical_PRD.md` §14, `docs/implementation-spec.md`, `docs/ui-ux-page-description.md` (what is built today).
**Visual prototypes:** `docs/design/demos/` (§ 11). They are static HTML, not app code.

---

## 1. Direction

| | |
|---|---|
| **Purpose** | Write something to your future self (or someone you love), seal it, and wait. The UI has to make *sealing* feel weighty and *opening* feel like a reward. |
| **Audience** | People marking life moments: graduations, relationships, birthdays, letters to self. Low frequency, high emotion. They scan the Timeline for "what opens next". |
| **Tone** | Premium, nostalgic, warm. Like a pressed-flower scrapbook in daylight; like a night sky while you wait. |
| **Memorable detail** | **Two times of day.** Daylight (cream and rose) is for writing and remembering. **Midnight** (navy with warm sand) is for waiting: the splash, the locked Capsule, the countdown. Sealing a Capsule moves it from day into night; unlocking brings it back into the light. |
| **Constraints** | Flutter web (Material 3 theme tokens in `core/theme/app_theme.dart`), bundled fonts only (D-13, CSP), WCAG 2.1 AA, 48 px targets, 3-second cold load, English only (D-26), reduced motion honoured. |

What changes from the approved §14 "Soft Rose & Ivory":

- A **deeper rose** (Rosewood) carries filled buttons with white labels, so primary actions read as confident, as in the reference.
- **Midnight navy** is added as a second surface family for the "waiting" moments.
- **Soft gradients** (blush to petal, midnight to dusk) on hero areas, the cover placeholder and the locked view. Gradients never sit behind body text smaller than 18 px.
- **Italic serif** accents (taglines, letter salutations) give the handwritten feel without a script font.
- Everything else from §14 stays: Lora + Inter, 4-pt spacing, 16 / 12 / 24 radii, icon + text badges, one primary button per screen.

---

## 2. Colour

All values are tokens. Widgets never use raw hex values (the existing raw-colour scan test keeps applying). Contrast ratios were computed with the WCAG 2.1 formula.

### 2.1 Palette (raw values)

| Family | Token | Name | Hex | Notes |
|---|---|---|---|---|---|
| Rose | `rose50` | Blush Mist | `#FCE8EE` | Tinted surfaces, selected rows, chips |
| | `rose100` | Petal | `#F6D3DE` | Gradient stops, hover on tinted surfaces |
| | `rose200` | Blush Pink | `#F8E9ED` | *Existing* `secondary`; cover placeholder base |
| | `rose400` | Dusty Rose | `#D98FA5` | *Existing* `primary`; now decorative and selection fill (plum label) |
| | `rose500` | Rose | `#E0527F` | **New.** Focus glow, gradient start, decorative accents (not for text) |
| | `rose600` | Rosewood | `#CC3A6C` | **New.** Filled primary button (white label 4.78 : 1), selected chips, accent line of headlines |
| | `rose700` | Deep Rose | `#C2336A` | **New.** Links and rose text on blush (4.8 : 1 on `#FDF1F4`), focus ring |
| | `rose800` | Berry | `#A82A5B` | **New.** Pressed state |
| | `wine` | Wine | `#4A1F3D` | **New.** Headings (12.3 : 1 on blush) |
| | `bg` | Blush page | `#FDF1F4` | **New.** Page background on every Daylight screen (replaces Ivory as the page colour) |
| Neutral (warm) | `ivory` | Warm Ivory | `#FFF9F6` | *Existing* app background |
| | `white` | Surface | `#FFFFFF` | Cards, dialogs, inputs |
| | `plum` | Deep Plum | `#493044` | *Existing* text |
| | `plum600` | Muted Plum | `#7A5F72` | *Existing* `textSecondary` |
| | `plum400` | Input Border | `#9C7C8B` | *Existing* `borderInput` |
| | `plum100` | Divider | `#E7D3DA` | *Existing* `divider` |
| Accent | `peach` | Muted Peach | `#E8C7B9` | *Existing* `accent`; Upcoming badge |
| Midnight | `midnight` | Midnight | `#25234A` | **New.** Splash, side rail, locked Capsule, countdown panels (a violet navy, as on the board) |
| | `midnight700` | Dusk | `#2A2F55` | **New.** Raised surfaces on Midnight, gradient stop |
| | `onMidnightMuted` | Starlight | `#A9A6C4` | **New.** Secondary text on Midnight |
| | `sand` | Hourglass Sand | `#F4B9A8` | **New.** Warm accent on Midnight. The hourglass sand itself is rose (`#FBC7D7` to `#E0527F`) |
| Status | `error` / `onErrorContainer` / `errorContainer` | | `#B3261E` / `#8C1D18` / `#FBE4E2` | *Existing* |
| | `success` / `onSuccessContainer` / `successContainer` | | `#2E7D5B` / `#1E5E43` / `#E1F1E8` | *Existing* |
| | `warning` / `onWarningContainer` / `warningContainer` | | `#8A5A00` / `#6B4500` / `#FBEBD0` | *Existing* |

### 2.2 Semantic tokens (what components use)

| Semantic token | Maps to | Use | Contrast |
|---|---|---|---|
| `bg.canvas` | ivory | Every page background in Daylight | – |
| `bg.surface` | white | Cards, inputs, dialogs, sheets | – |
| `bg.tinted` | rose50 | Selected chip, selected nav item, AI suggestion box, unread notification row | plum on it 10.0 : 1 |
| `bg.night` | midnight | Splash, locked Capsule hero, countdown | white 15.7 : 1 |
| `bg.nightRaised` | midnight700 | Cards on night | white 12.8 : 1 |
| `text.primary` | plum | Headings, body | 13.4 : 1 on ivory |
| `text.secondary` | plum600 | Metadata, helper text | 5.4 : 1 on ivory, 4.8 : 1 on rose50 |
| `text.onNight` | white | Text on night | 15.7 : 1 |
| `text.onNightMuted` | onMidnightMuted | Secondary text on night | 6.7 : 1 |
| `text.link` | rose600 | Links and text buttons on ivory / white | 4.9 : 1 on ivory |
| `action.primary` | rose600 | Filled primary button | white label 5.2 : 1 |
| `action.primaryHover` | rose700 | Hover | white label 6.1 : 1 |
| `action.primaryPressed` | rose800 | Pressed | white label 7.6 : 1 |
| `action.secondary` | rose50 + plum100 border | Secondary button | plum label 10.0 : 1 |
| `action.selected` | rose400 | Selected segmented control, active filter pill | plum label 4.7 : 1 |
| `action.destructive` | error | Delete confirmations only | white 6.3 : 1 |
| `focus.ring` | rose700 (on light), sand (on night) | 2 px ring, 2 px offset | ≥ 3 : 1 against both neighbours |
| `border.input` | plum400 | Input outlines | 3.6 : 1 |
| `border.subtle` | plum100 | Card hairlines, dividers (decorative) | – |
| `accent.sand` | sand | Countdown digits underline, hourglass sand, sparkles | 8.7 : 1 on midnight |

### 2.3 Gradients

| Token | Value | Where |
|---|---|---|
| `gradient.blush` | `linear-gradient(135deg, #FCE8EE 0%, #F6D3DE 55%, #F8E9ED 100%)` | Landing hero background, auth side panel, cover placeholder |
| `gradient.rose` | `linear-gradient(135deg, #CC3A6C 0%, #B8325F 100%)` | Every primary button, selected chip and active rail item (white label ≥ 4.5 : 1 across the fill) |
| `gradient.night` | `radial-gradient(90% 60% at 50% 62%, #4A3A72 0%, #2C2852 45%, #1E1C3E 100%)` | Splash, locked Capsule hero (glow sits behind the hourglass) |
| `gradient.dawn` | `linear-gradient(180deg, #1C2140 0%, #6E4A6E 55%, #F6C9D6 100%)` | The unlock transition (night into day) |

### 2.4 Colour rules

1. White on **Dusty Rose** (`rose400`) is still not allowed (2.5 : 1). White labels go on `rose600` or darker only.
2. Dusty Rose is never used for text, icons or borders on light backgrounds. Use `rose600` (links) or `rose700` (focus).
3. Gradients sit behind display text (≥ 28 px) or images only. Body text sits on a solid surface or a scrim.
4. Midnight is a **section** colour, not a dark theme. The app stays light mode (D-27); see C-03.
5. Status is never colour alone (icon + label), unchanged.
6. One hue does not run the whole screen: every Daylight screen has white cards, plum text and at most two rose accents in the first viewport.

---

## 3. Typography

Families stay **Lora** (serif) and **Inter** (sans), bundled. The reference's handwritten script lines become **Lora Italic**, which must be added as an asset (see C-05). Until then, the italic style falls back to synthesized oblique of Lora Regular.

| Token | Family | Size / line height (desktop → mobile) | Weight | Tracking | Use |
|---|---|---|---|---|---|---|
| `display.hero` | Lora | 56 / 62 → 36 / 42 | 500 | -0.5 px | Landing hero only |
| `display.small` | Lora | 40 / 48 → 30 / 36 | 500 | -0.25 px | Splash wordmark, Timeline greeting |
| `headline` | Lora | 28 / 36 → 24 / 32 | 500 | 0 | Page titles |
| `title.large` | Lora | 22 / 28 | 500 | 0 | Dialog titles, Capsule Details title |
| `title.medium` | Lora | 18 / 24 | 500 | 0 | Card titles |
| `script` | Lora Italic | 20 / 28 → 18 / 26 | 400 | 0 | Taglines ("Capture today, cherish forever."), letter salutation |
| `countdown` | Inter | 48 / 52 → 36 / 40 | 600, tabular figures | 0 | Locked countdown digits |
| `body.large` | Inter | 16 / 24 | 400 | 0 | Body, inputs |
| `body.medium` | Inter | 14 / 20 | 400 | 0 | Secondary body, notifications |
| `label.large` | Inter | 14 / 20 | 600 | 0.1 px | Buttons |
| `label.medium` | Inter | 12 / 16 | 500 | 0.2 px | Form labels, metadata |
| `label.small` | Inter | 12 / 16 | 500 | 0.4 px, sentence case (no all-caps labels) | Badges, counters |
| `label.overline` | Inter | 14 / 20 | 500 | 0, sentence case, rose700 | Section labels, only where they add information |
| `message` | Lora | 18 / 30 | 400 | 0 | Reading the unlocked Message (unchanged) |

Rules: emphasis in headings uses **rose600 + italic** on one or two words ("in *time*."), never a whole line. Maximum line length 68 characters for body, 680 px reading width for the Message. Text scales to 200 % without clipping (unchanged).

---

## 4. Spacing, radius, elevation, layout

| Category | Tokens |
|---|---|
| Spacing (4-pt) | `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · 2xl 32 · 3xl 48 · 4xl 64 · 5xl 96` (5xl new: landing section rhythm) |
| Screen padding | 16 (< 600) · 24 (600–1023) · 32 (1024–1279) · 48 (≥ 1280) |
| Radius | `sm 8` (thumbnails) · `control 12` (buttons, inputs) · `card 16` · `panel 24` (dialogs, sheets, hero panels) · `pill 999` (chips, badges, segmented controls) |
| Elevation | `card`: 0 1 2 rgba(73,48,68,.06), 0 4 12 rgba(73,48,68,.06) · `raised`: 0 2 4 rgba(73,48,68,.08), 0 12 32 rgba(73,48,68,.10) · **new** `glow`: 0 10 30 rgba(181,71,107,.28) (primary button on hero only) · **new** `night`: 0 20 60 rgba(12,14,30,.45) (cards on midnight) |
| Polaroid | white 10 px frame (bottom 36 px), rotation -3° to 4°, `raised` shadow. Decorative only, used on landing and unlock |
| Max widths | content 1280 · reading 680 · auth card 440 · dialog 480 |
| Breakpoints | unchanged: < 600 one column · 600–1023 two · 1024–1279 three · ≥ 1280 four |
| Targets | ≥ 48 × 48 px everywhere (bottom nav items 56 px tall) |

---

## 5. Components

Existing components keep their API and tests; the table gives their new look. **New** marks components that do not exist in `core/widgets/` today.

| Component | Specification |
|---|---|
| **Logo** | Hourglass mark (two triangles in a frame, sand in `sand` or `rose600`) + "TimeCapsule" in Lora 500. Mark-only at < 360 px. Kept from the reference and current branding. |
| **Primary button** | `action.primary` fill (or `gradient.rose`, C-02), white `label.large`, radius 12, height 48 (52 on hero), padding 0 24. Hover `rose700`, pressed `rose800`, 150 ms. Optional trailing arrow icon on marketing CTAs. One per screen. |
| **Secondary button** | `rose50` fill, plum100 1 px border, plum label. |
| **Text button / link** | `rose600`, underline on hover and focus. |
| **Destructive button** | `error` fill, white label; delete confirmations only (unchanged). |
| **Icon button** | 48 px circle, plum icon, `rose50` hover. Bell carries a badge. |
| **Text input** | white fill, plum400 1 px border, radius 12, height 52, **leading icon** (person, mail, lock) in plum600, label above the field (`label.medium`) rather than floating. Focus: 2 px rose700. Error: 2 px error + message below. Password fields get a **show/hide eye toggle** (new, client-only). |
| **Chip (choice)** | pill, 36 px visual / 48 px target, white with plum100 border; selected = `rose600` fill + white label + check icon. Used for Category, Recipient, Tone. |
| **Segmented control** (new) | pill track `rose50`; selected segment white with `card` shadow. List/Grid toggle, sort, notification filter. |
| **Filter pill** (new) | pill, `bg.surface`, dropdown caret; active = `rose400` fill + plum label + count. |
| **StatusBadge** | unchanged rules (icon + label). Colours: Draft `rose50` + border / plum · Sealed `midnight` / white · Upcoming `peach` / plum · Unlocked `rose400` / plum. Badges on covers get a white 1 px ring for legibility. |
| **CapsuleCard** | white, radius 16, `card` shadow; 16:9 cover with a bottom scrim gradient; badge **over** the cover top-left; Lora title; metadata row (category or Custom Label · Opening Date with calendar icon); Countdown row for Sealed / Upcoming. Hover (pointer only): lift 4 px + `raised`, cover zooms 1.04, 250 ms. **List variant**: 120 px square cover left, text right. |
| **Countdown** | Inline variant unchanged (`schedule` icon + "Opens in 2d 3h 4m"). **New display variant** for Capsule Details: three or four tiles (Days · Hours · Mins [· Secs under one day]) in `countdown` type on `bg.nightRaised`, labels in `label.small` muted, `aria-live="off"` with a separate polite announcement once per minute. Same `countdownText` source. |
| **Cover placeholder** | `gradient.blush` + camera icon + "Add a cover photo" (editor) / image icon (cards). |
| **Upload tile** (new) | dashed 1.5 px plum400 border, radius 16, `rose50` on hover/drag, progress ring per file, reason text in error colour. |
| **Photo strip** | 88 px rounded thumbnails, caption + description fields beside (desktop) or below (mobile). |
| **ConfirmDialog** | white, radius 24, `raised`, plum scrim 40 %; illustrated icon in a 56 px `rose50` circle; title `title.large`; destructive uses the destructive button. Text unchanged. |
| **Sheet / drawer** (new) | Right side sheet 440 px on ≥ 1024; bottom sheet (radius 24 top) below. Used for Write with AI (C-17) and filters on mobile. |
| **Top bar** | 64 px, ivory at 85 % with backdrop blur, hairline bottom. Logo left; bell + avatar right. |
| **Side navigation** (new, ≥ 1024) | 248 px `midnight` rail: logo, nav items (Timeline, Notifications, Profile settings), **New capsule** button, Lora Italic footer line. Active item = `rose600` pill with white label. |
| **Bottom navigation** (new, < 600) | 4 destinations + a centred raised **New capsule** button: Timeline · Notifications · [+] · Profile. 64 px + safe area. Active = rose600 icon + label. |
| **Banner** (time zone, offline) | warningContainer, radius 12 inset (not full-bleed), icon left, actions right. Text unchanged. |
| **Empty state** (new pattern) | small line illustration (hourglass / envelope) in rose400, one Lora sentence, one action. |
| **Skeleton** (new pattern) | `rose50` blocks with a 1.4 s shimmer (static under reduced motion), same geometry as the loaded content. |
| **Toast / snackbar** | plum fill, white text, radius 12 (unchanged); used for "Saved." style confirmations that today are inline text. Inline text stays for screen-reader live regions. |

---

## 6. Screen-by-screen specification

Each screen keeps every field, rule, text and route listed in `docs/ui-ux-page-description.md`. Below is only what the redesign adds or changes. "Unchanged behaviour" means exactly that.

### 6.1 Splash (new presentation, no new route)

- **When:** first paint on a cold load only, while the session check runs (today `/loading` and the Flutter bootstrap). Not shown on in-app navigation.
- **Look:** `gradient.night` with faint stars, centred hourglass, "TimeCapsule" in `display.small` white, `script` tagline "Capture today, cherish forever." in Starlight. No progress bar.
- **Motion (one orchestrated sequence, about 3.3 s if loading lasts that long):**
  1. 0–0.9 s: stars fade in; the hourglass frame draws itself, upside down.
  2. 0.65–1.4 s: the glass turns over (slight overshoot), like someone turning an hourglass.
  3. 1.0–1.8 s: the wordmark letters rise and unblur one by one (45 ms stagger); the tagline fades in.
  4. 1.4–2.9 s: sand pours from top to bottom with three falling grains; a warm sand halo swells once behind the glass.
  5. Exit (760 ms): the night closes like an iris onto the header logo while the hourglass shrinks into it and turns plum. The page underneath then plays its one load reveal.
- **Cut short:** when loading ends early, or on click / Enter / Escape, every stage jumps to its end and the exit plays at once.
- **Timing:** shown for as long as loading takes, **minimum 0 ms, never padded**. If loading finishes in < 400 ms the splash is skipped (no flash). Fades out in 250 ms. Must not move the 3-second cold-load budget (C-06).
- **Web note:** the pre-Flutter part lives in `web/index.html` as inline HTML/CSS (no external hosts, CSP unchanged).
- **Reduced motion:** static hourglass, no sand.

### 6.2 Landing (`/`)

- **Header:** logo left; **Log in** (text) and **Get started** (primary, small) right. No Features / Pricing / FAQ (C-07).
- **Hero (desktop two columns 6/6, tablet stacked, mobile stacked):** `display.hero` "Your memories deserve a place in time." (no overline, no italic accent word); body "Capture today, revisit tomorrow. Write a message, add photos, seal it, and let it open on the day you choose."; **Create your account** (primary, → `/sign-up`), "or **Log in**" link. Right: two overlapping polaroids (illustration, C-21) with a Lora Italic caption "A little piece of today, for tomorrow." Background `gradient.blush`. No petals or other looping decoration on the landing.
- **How it works (3 steps):** Write, Seal, Open on the day, as an ordered list on one hairline rule with large Lora numerals (it is a real sequence). No cards, no icons. One sentence each, from FR-02, FR-05.
- **Night band:** a `midnight` section showing a sample locked Capsule card with a live countdown and the line "Until then, keep dreaming." This previews the locked experience.
- **Closing CTA + footer:** one sentence, Create your account, © line.
- **Signed-in users:** still redirected to the home (unchanged).

### 6.3 Authentication (Sign up, Check your email, Verify, Log in, Forgot, Reset)

- **Layout:** ≥ 1024: split screen, left 5/12 `gradient.blush` art panel with logo, polaroid and tagline; right 7/12 ivory with the form card (max 440). < 1024: single column, logo + small art header (160 px), then the card.
- **Card:** white, radius 24, `card` shadow, padding 32 (24 mobile). Icon illustration on status screens (envelope with check for Check your email and Verify; padlock for Forgot; shield for Reset).
- **Titles (reference wording, behaviour unchanged):** Sign up "Create your account" + subtitle "Start your journey of memories". Log in "Welcome back" + "Sign in to continue your journey". Others keep their current titles.
- **Fields:** same fields, rules and error texts as today, with leading icons and the show/hide password toggle. No "Remember me" (C-08). No "Confirm password" unless C-10 is approved.
- **Check your email:** current text; "Didn't receive the email?" leads to **Sign up again** (which resends, as today), not a Resend endpoint (C-09).
- **Errors:** inline `ErrorText` becomes an error banner inside the card (errorContainer, icon, same text, same live region).

### 6.4 Signed-in shell

- **≥ 1024:** Midnight side rail (§ 5) + content area on ivory. The bell and avatar move to the top-right of the content area.
- **600–1023:** top bar with logo, bell, avatar; New capsule as a floating action button bottom-right.
- **< 600:** compact top bar (logo mark, bell) + bottom navigation (§ 5).
- The time zone banner sits under the top bar, inside the content column.
- Destinations: Timeline (home), Notifications, Profile settings, New capsule. No "Capsules" page separate from the Timeline (C-14).

### 6.5 Memory Timeline (home, `/timeline`, tickets #14 / #15; not built yet)

- **Greeting row (replaces the reference's large hero, C-19):** "Good evening, Prova" in `display.small`, a Lora Italic line ("3 capsules are waiting for their day."), and on desktop a compact **Next to open** card: midnight background, cover thumbnail, title, inline Countdown. Height ≤ 220 px so cards start in the first viewport.
- **Toolbar (sticky under the top bar):** status filter pills (All · Draft · Sealed · Upcoming · Unlocked), Category filter (Personal, Celebration, Relationship, Other incl. Custom Labels), Role filter (All · Created by me · Received), sort segmented control (Opening soonest · Recently created), List/Grid segmented control. On mobile the filters collapse into a **Filters** button that opens a bottom sheet; sort and view stay visible.
- **Grid:** 1 / 2 / 3 / 4 columns by breakpoint, gap 16 / 24. **List:** one column of list-variant cards, max width 880.
- **Cards:** CapsuleCard (§ 5). Draft cards show "Not yet scheduled" when no Opening Date. Received cards show "From {Owner name}" with the Owner's avatar (allowed by the avatar sharing rule for non-draft linked Capsules).
- **Paging:** 20 per page, infinite scroll, skeleton cards while loading the next page.
- **States:** loading = 8 skeleton cards; empty (no Capsules) = hourglass illustration, "Your first capsule is waiting to be written.", New capsule; empty (filters) = "No capsules match these filters." + Clear filters; error = banner with Retry; offline = warning banner, cached cards stay.
- **Persistence:** list/grid and sort remembered in browser storage (unchanged requirement).

### 6.6 Capsule editor (`/capsules/new`, `/capsules/:id/edit`)

- **Layout ≥ 1024:** two columns. Left (7/12): the form in grouped white section cards: *Cover*, *Words* (Title, Category, Custom Label, Message, Write with AI), *Photos*, *When and who* (Opening Date, Recipient). Right (5/12, sticky): **Live preview** of the CapsuleCard as it will appear on the Timeline, a **Ready to seal** checklist (title, Category, Message, cover, Opening Date, Recipient: each ticked or "missing"), and the action stack: **Seal capsule** (primary), **Save draft** (secondary), **Delete draft** (text, error colour).
- **Layout < 1024:** single column, preview and checklist collapse into a "Preview" disclosure above the actions; a **sticky bottom action bar** holds Save draft + Seal capsule.
- **Cover:** large 16:9 drop zone with `gradient.blush` placeholder, camera icon, "Upload a cover photo"; drag-and-drop on desktop added to the existing chooser (same type and size checks).
- **Category / Recipient:** choice chips with icons (Personal = person, Celebration = party, Relationship = heart, Other = tag; Not yet / Myself / Someone else).
- **Message:** taller editor (min 10 lines), Lora 18/30 when typing (matches how it will be read), counter at 80 %.
- **Photos:** upload tile + grid of thumbnails (4 per row desktop, 3 tablet, 2 mobile); click a thumbnail to edit caption/description in place. "Photos (n / 30)". Per-file progress and reasons unchanged. No video (C-11).
- **Opening date:** date field with calendar icon showing the full date and a helper line "Opens at midnight in Asia/Dhaka (your Home Time Zone)". Picker range unchanged.
- **Seal:** confirm dialog with a padlock illustration; same texts. On success: 600 ms "sealing" animation (card slides into an envelope / wax seal, night tint washes over) then the sealed view / Capsule Details.
- **States:** unchanged texts; MISSING_FIELDS also highlights the checklist rows; offline banner unchanged; autosave is **not** added.

### 6.7 Write with AI (`/ai-assistant`)

- **Presentation:** desktop opens as a right **side sheet** over the editor (the editor stays visible); mobile keeps a full-screen page. The route can stay `/ai-assistant` (C-17).
- **Content (unchanged behaviour):** "What do you want to say?" (1,000 max, counter at 800), Tone chips (Emotional, Motivational, Friendly, Inspirational), Recipient (optional, free text, 100), Occasion (optional, free text, 100). Not dropdowns, not 500 (C-13).
- **Generate:** primary button with a sparkle icon. Loading: the suggestion box shows three shimmering lines and "Finding the right words…".
- **Suggestion:** `rose50` box, Lora 18/30, Lora Italic salutation styling; "{n} left today" chip; **Use this message** (primary), **Regenerate** (secondary), **Write it myself** (text).
- **Errors:** warning banner for the daily limit, error banner for unavailable (same texts).

### 6.8 Notifications (`/notifications`)

- **Layout:** reading width 680, centred; on desktop also reachable as a 400 px popover from the bell (shows the latest 5 + "See all").
- **Rows:** 40 px leading icon tile by type (`rose50` circle): sealed = envelope, 7 days = calendar, 1 day = hourglass, unlocked = open lock. Title in Lora 16 ("Your capsule "Graduation Day" opens in 7 days" composed from type + title), date in `label.medium`. Unread: `rose50` row, 8 px rose600 dot, semibold title. No avatars (notifications carry no person, C-22).
- **Filter:** All / Unread segmented control, client-side over loaded pages (C-12).
- **Grouping:** "Today", "This week", "Earlier" headers.
- **Empty:** envelope illustration, "No notifications yet."; **loading:** skeleton rows; **error:** banner with Retry; **Load more** stays (or infinite scroll).
- **Tap:** unchanged (mark read, then open the Capsule).

### 6.9 Profile settings (`/settings`)

- **Header card:** 112 px avatar with an edit badge (opens the file chooser), name in `headline`, email below (read-only).
- **Sections as cards:** *Account* (Full name), *Preferences* (Reminders switch with its subtitle; Home time zone row showing "Asia/Dhaka (GMT+6)", opens the searchable picker), *Security* (**Change password** secondary button that opens a dialog with Current / New password, C-18), *Session* (**Log out**, text button in error colour; logs out at once, unchanged).
- **Save:** sticky "Save changes" bar appears only when the form is dirty; success shows a toast "Saved." plus the existing live-region text.

### 6.10 Capsule Details – Locked (#16; not built yet)

- **Hero:** full-width `gradient.night` panel (radius 24 on desktop, full-bleed on mobile) with a slowly turning hourglass illustration, "Your capsule will open in", display Countdown tiles (Days · Hours · Mins; Hours · Mins · Secs under a day), and the Lora Italic line "Until then, keep dreaming."
- **Below (Daylight):** cover (shown sharp; the cover is visible before unlock per spec), title, Sealed / Upcoming badge, "For {Recipient}" or "For you", Opening Date with Home Time Zone. No Message or Photos.
- **Owner actions:** Delete (#18, destructive confirm) and the Invite Message panel (#19) as a secondary card.
- **At the Unlock Moment:** the page re-fetches; the Unlocked experience starts.

### 6.11 Capsule Details – Unlocked (#17, #21; not built yet)

- **Unlock moment (first open only, `first_opened_at` empty):** 1.2 s `gradient.dawn` transition (night to day), the envelope opens, polaroids fan out; then a dialog-style card "Dear Future Me," (title in Lora Italic), the first lines of the Message, and **Explore your memories** (primary). Skippable with one tap / Escape. Reduced motion: a simple 150 ms fade (C-16).
- **Page:** cover hero with Unlocked badge; Message in a "letter" card (white, faint ruled background, Lora 18/30, reading width 680); photo gallery as a polaroid grid (rotations ±2°), click opens a lightbox with caption and description, arrow-key navigation.

### 6.12 Modals and pickers

ConfirmDialog, time zone picker, date picker and file chooser keep their behaviour; they adopt the dialog look (§ 5). The time zone picker gets a sticky search field and shows the GMT offset beside each zone.

---

## 7. Responsive guidelines

| | Mobile < 600 | Tablet 600–1023 | Desktop 1024–1279 | Wide ≥ 1280 |
|---|---|---|---|---|---|
| Navigation | Bottom nav + centre New capsule | Top bar + FAB | Midnight side rail | Side rail |
| Timeline grid | 1 column (list default) | 2 columns | 3 columns | 4 columns |
| Editor | Single column, sticky bottom actions | Single column, sticky bottom actions | Form + sticky preview rail | Same, max 1280 |
| AI assistant | Full page | Full page | Side sheet 440 | Side sheet 440 |
| Auth | Single column, art header | Single column, art header | Split 5/7 | Split 5/7 |
| Landing hero | Stacked, polaroids below text, 36 px headline | Stacked | Two columns | Two columns, 56 px |
| Dialogs | Bottom sheets for pickers; dialogs full-width minus 16 | Centred 480 | Centred 480 | Centred 480 |

Rules: no horizontal scroll at 320 px; long titles wrap to two lines then ellipsis on cards (full title on Details); counters and toolbars keep fixed heights; images use `object-fit: cover` with fixed aspect ratios so nothing shifts while loading.

---

## 8. Motion and interaction

| Token | Value | Use |
|---|---|---|
| `motion.ease` | `cubic-bezier(.22,.8,.24,1)` for 80 % of motion; exits use `cubic-bezier(.4,0,1,1)`; loops use sine `cubic-bezier(.45,0,.55,1)` | Personality: Premium-calm. No overshoot except the seal stamp |
| `motion.fast` | 160 ms | Hover, press (`scale .97`), chip select, radio dot, nav icon press |
| `motion.base` | 280 ms | Card lift (−4 px + raised shadow), cover zoom (1.05 over 700 ms), dialog scrim, toast |
| `motion.slow` | 480 ms | Page entrance (rise 12 px + fade, 50 ms stagger, max 8 items), sheets, dialogs, scroll reveal of landing blocks (once) |
| `motion.ceremony` | 600 ms (seal), 1,200 ms (unlock) | The two emotional moments only |
| `motion.splash` | about 3.5 s, once | Mark rises, letters unblur (40 ms stagger), big hourglass rises and pours, bar fills, then the night irises into the header logo (760 ms) |
| `motion.ambient` | 5–14 s loops | Hourglass glow breathes and its orbit ring turns (splash, Locked); flower sprays sway ±2°; hero polaroid floats ±4 px; six hero petals drift (landing only). All off under reduced motion (C-04) |
| `motion.tick` | 360 ms | A countdown digit that changes drops in from −6 px |

- Every animation respects `prefers-reduced-motion` / `MediaQuery.disableAnimations`: reveals and ceremonies become a 150 ms fade or nothing; ambient loops stop; the countdown still updates.
- No animation blocks input; ceremonies are skippable.
- Hover effects apply only on `(hover: hover)` devices.
- Countdown digits change without flipping animation (avoids distraction and screen-reader chatter).

---

## 9. Accessibility and consistency requirements

- WCAG 2.1 AA for every pairing in § 2.2; the existing contrast unit test is extended with the new tokens.
- Visible focus ring on every focusable element (rose700 on light, sand on night), 2 px with 2 px offset.
- Targets ≥ 48 px; bottom-nav items 56 px tall.
- All decorative imagery (petals, polaroids, hourglass) hidden from assistive technology; real covers and photos use the caption or "Cover image".
- Live regions stay where they are today (errors, status text, banner, bell label).
- Countdown: visual tiles are `aria-hidden`; one text equivalent ("Opens in 3 days, 4 hours") is exposed and updated at most once per minute.
- Text scales to 200 % without clipping; layouts are tested at 360, 768, 1280 and 1920 (unchanged).
- Consistency: one primary button per view; Lora for anything the user wrote or titles, Inter for interface text; the same four icons for the four statuses everywhere; status colours identical on cards, badges and notifications.

---

## 10. Conflicts and decisions awaiting approval

> **Revision 2 (aligned to the owner's second reference board).** Tokens in §2 and motion in §8 now follow the board: hot rose `#CC3A6C` pills with a rose gradient, wine headings with a rose last line ("in time."), blush page, violet-navy Midnight, cosmos flower sprays, pill-shaped chips and buttons, a large glowing hourglass on splash and Locked, colon countdown tiles. The editor drops the side preview and seal checklist (not on the board) and uses cover-left / fields-right with radio recipients. Rows changed in this revision: C-01, C-04, C-07, C-15, C-19, C-25.

Each item conflicts with an approved document or adds something not in scope. Decisions are recorded in [ADR-0014](../adr/0014-rose-and-midnight-replaces-soft-rose-and-ivory.md). All 25 are decided. "Proposal" is what the prototypes show.

| ID | Topic | Approved today | Reference / proposal | Options | Decision |
|---|---|---|---|---|---|
| C-01 | Primary button colour | TPRD §14.1/§14.5: Dusty Rose fill with **plum** label; white on rose not allowed | White label on **Rosewood `#CC3A6C`** with the rose gradient to `#B8325F` (white label 4.78 to 5.74 : 1) | A) approve Rosewood · B) keep plum on Dusty Rose | **A: Rosewood, white label** (ADR-0014) |
| C-02 | Gradients | §14: "No heavy gradients" | Soft gradients on hero, auth panel, cover placeholder, night panels; optional gradient on primary buttons | A) approve all · B) backgrounds only, solid buttons (recommended) · C) none | **A: all, incl. buttons** (ADR-0014) |
| C-03 | Midnight surfaces | D-27 light mode only; no navy token | Navy **sections** (splash, side rail, locked hero), not a dark theme | A) approve · B) use Deep Plum instead of navy | **A: approved** (ADR-0014) |
| C-04 | Looping animation | §14.6: no looping decorative animation | Gentle loops on splash, landing hero and Locked hero only (glow, orbit, sway, float, petals); off under reduced motion | A) approve · B) Locked only · C) none | **A: three places** (ADR-0014) |
| C-05 | Italic serif | Lora 400/500 upright bundled only (D-13) | Add **Lora Italic 400** (Latin subset, ≈ 50–60 KB) for taglines and salutations | A) add the asset · B) no italics | **A: add the asset** (ADR-0014) |
| C-06 | Splash screen | Not a requirement | Show only while loading, never padded, skipped under 400 ms | A) approve · B) no splash | **Approved (A)** (ADR-0014) |
| C-07 | Landing nav: Features / Pricing / FAQ | No such pages; no pricing in MVP | Replaced by "How it works" (an anchor on the page) and "Log in" | Confirm removal | **Confirmed** (ADR-0014) |
| C-08 | "Remember me" on Log in | Refresh cookie always lasts 30 days (ADR-0007) | Removed | Confirm removal (or new requirement: session-only cookie) | **Confirmed: removed** (ADR-0014) |
| C-09 | "Resend it" on Check your email | No resend endpoint; repeat sign-up resends | Link "Sign up again" | A) keep link · B) new resend endpoint (backend work) | **A: "Sign up again" link** (ADR-0014) |
| C-10 | Confirm password field | Not in spec (Sign up, Reset) | Not shown; eye toggle instead | A) add a client-only confirm field · B) eye toggle only (recommended) | **B: eye toggle only** (ADR-0014) |
| C-11 | "Photos or Videos" | Photos only (FR-04) | Photos only | Confirm | **Confirmed** (ADR-0014) |
| C-12 | Notifications All / Unread tabs | API has no unread filter | Client-side filter over loaded pages | A) client-side · B) add `?unread=true` to the API · C) no tabs | **C: no tabs in MVP** (ADR-0014) |
| C-13 | AI form | 1,000-char description; free-text recipient and occasion | Unchanged (reference shows 0/500 and dropdowns) | Confirm | **Confirmed** (ADR-0014) |
| C-14 | Mobile "Capsules" tab | Timeline is the only list | Bottom nav: Timeline · Notifications · + · Profile | Confirm | **Confirmed** (ADR-0014) |
| C-15 | Countdown format | `2d 3h 4m` text | Same text inline on cards; Days : Hours : Mins tiles with colons on Locked (and the landing preview) | Approve the tile variant | **Approved** (ADR-0014) |
| C-16 | Unlock ceremony | Not specified | 1.2 s dawn transition + letter card on first open | A) approve · B) simple reveal | **A: approved** (ADR-0014) |
| C-17 | AI as side sheet | Separate full-screen route | Side sheet on desktop, page on mobile, same route | A) approve · B) keep page everywhere | **B: page everywhere** (ADR-0014) |
| C-18 | Change password in a dialog | Inline form on Profile settings | Button opening a dialog | A) dialog · B) keep inline | **A: dialog** (ADR-0014) |
| C-19 | Timeline hero banner | PRD §8.2: cards, filters, toggle, bell, Create button | Board-style hero banner (headline, photo, Create a capsule) above Your capsules; greeting moves to the top bar; "Next to open" dropped | A) compact (recommended) · B) large hero as in the reference | **B: large hero as on the board** (ADR-0014) |
| C-20 | Desktop side navigation | Top bar with bell | Midnight side rail ≥ 1024 | A) approve · B) top bar everywhere | **A: approved** (ADR-0014) |
| C-21 | Photography | No marketing images exist | Prototypes use original SVG illustrations. Real photos need licensed assets, bundled on the app host (CSP) and inside the load budget | Decide on asset source | **Original SVG illustrations** (ADR-0014) |
| C-22 | Avatars in notifications | Notification rows hold type, title, date only | Type icons, no avatars | Confirm | **Confirmed** (ADR-0014) |
| C-23 | Owner avatar on received cards | Avatar sharing rule allows it for non-draft linked Capsules | "From {name}" + avatar on received cards | A) approve (needs Owner name/avatar in the Timeline response) · B) no | **B: no avatar; "From {name}" only when known** (ADR-0014) |
| C-25 | Decorative flowers and petals | Not specified | Original SVG cosmos sprays in corners (landing, auth, rail, editor, AI sheet); never behind text, `aria-hidden` | A) approve · B) remove | **A: approved** (ADR-0014) |
| C-24 | Snackbar "Saved." | Inline text only today | Toast + keep the inline live-region text | A) approve · B) inline only | **A: approved** (ADR-0014) |

---

## 11. Prototypes

Static HTML pages in `docs/design/demos/`. They use the bundled Lora and Inter fonts from `frontend/assets/fonts/`, original inline SVG artwork, and no external requests. They are **not** wired to the API and are not part of the Flutter build.

| File | Shows |
|---|---|
| `01-splash-landing.html` | Splash (draw, turn, pour, iris into the logo; click or Escape skips; "Replay intro" in the footer), landing hero, how it works, night band with a live countdown, closing CTA |
| `02-timeline.html` | Signed-in shell (side rail / bottom nav), greeting with Next to open, toolbar with working filters, sort and List/Grid, CapsuleCards in all four statuses, received card, empty state |
| `03-editor.html` | Editor with live preview and Ready-to-seal checklist, category / recipient chips, message counter, photo grid, Write with AI side sheet, Seal confirm dialog and the sealing animation |

**Preview:** open the files directly in a browser, or from the repo root:

```bash
python3 -m http.server 8790
```

then visit `http://localhost:8790/docs/design/demos/01-splash-landing.html`. Serve from the repo root, not `docs/`, because the pages load fonts from `frontend/assets/fonts/`. Resize the window (or use device mode) to see 360, 768, 1280 and 1920 px layouts. Turn on the OS "reduce motion" setting to see the reduced-motion behaviour.
