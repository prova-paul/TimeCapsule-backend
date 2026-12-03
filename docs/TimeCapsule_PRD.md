# Product Requirements Document (PRD) – MVP

**Version:** 1.4 \| **Date:** 17 November 2026, backend stack amended 29 November 2026 (ADR-0006 – ADR-0010), native Android and iOS apps added 1 December 2026 (ADR-0013, ADR-0015), hosted on Render and Supabase 2 December 2026 (ADR-0016), opening time added 2 December 2026 (ADR-0017) \| **Scope:** Initial MVP \| **Source:** TimeCapsule Project Plan

## 1. Product Overview

- TimeCapsule is a digital memory application, on the web and as native Android and iOS apps, for writing messages, saving photos, and sealing them into capsules for the user's future self or for others.

- Each capsule has a future opening date; it stays sealed until then and unlocks automatically.

- Everyone connected to a capsule is notified in the app when it unlocks.

- Key experiences: **AI-generated messages**, **in-app reminders**, and a chronological **memory timeline**.

- This PRD defines the MVP requirements for designers, developers, and testers.

### 1.1 Technology Stack

| **Component** | **Technology** | **Role in the product** |
|----|----|----|
| **Frontend** | Flutter (one codebase) | Responsive web application for mobile, tablet, and desktop browsers, plus native Android and iOS apps with the same features, accounts and data |
| **Backend** | NestJS | Business logic, access control, and scheduled jobs |
| **Database** | PostgreSQL | Users, capsules, messages, photos, and notification records |
| **Authentication** | NestJS (built-in) | Registration, login, email verification, and password recovery |
| **File Storage** | Supabase Storage through its S3-compatible API, or Cloudflare R2 (ADR-0016); local disk in development | Private storage for cover images, photos, and profile pictures |
| **AI Integration** | OpenAI API | Personalized message generation |
| **Testing** | Playwright | End-to-end testing of user workflows |
| **Deployment** | Render + Supabase (ADR-0016) | One Render service serves the web app and the API (`/api`) on its `onrender.com` address; PostgreSQL on Supabase; files on Supabase Storage (S3-compatible; Cloudflare R2 also supported); email through Gmail SMTP. Local development still runs on one machine (ADR-0013) |

## 2. Problem Statement and Goals

### 2.1 Problem Statement

- Personal memories are scattered across phone galleries, chat apps, and social media.

- Memories are rarely revisited with intention.

- There is no simple way to send a message to a specific future moment.

- Many people find it hard to put their feelings into words.

- Collecting a group's messages and photos in one place is difficult.

### 2.2 Goals

| **Goal** | **What it means for the MVP** |
|----|----|
| **Preserve memories** | Users can save personal messages, photos, and meaningful moments in a secure digital capsule. |
| **Connect past and future** | Users can address a capsule to their future self or to another person, to be opened on a chosen date. |
| **AI-powered experience** | Users can generate a personalized message from their own description and preferred tone, then edit it. |
| **Scheduled access** | Capsules unlock automatically on their opening date, never earlier. |
| **User-friendly platform** | A simple, responsive, and secure experience across devices. |

## 3. Target Users and User Roles

### 3.1 Target Users

- **Individuals** writing to their future selves, such as students before exams or people starting a new chapter.

- **Friends and families** marking milestones such as birthdays, anniversaries, and graduations.

- **Couples and close friends** sending a message for a special date.

### 3.2 User Roles

| **Role** | **Who** | **Permissions** |
|----|----|----|
| **Registered User (Capsule Owner)** | Any verified user; becomes the owner of every capsule they create | Create, edit, and delete drafts; seal the capsule; open it when unlocked |
| **Capsule Recipient** | The person the capsule is addressed to (the owner, or another person identified by email) | See the locked capsule and its countdown; open and view all content once unlocked; read-only access |

- Roles are assigned per capsule; one person can own one capsule and receive another.

- There is no Admin role in the MVP.

## 4. Functional Requirements

### FR-01: Authentication and Profile Management

- Users can sign up with their name, email address, and password.

- Users must verify their email address before they can log in.

- Passwords must be at least 8 characters long and include a letter and a number.

- Users who forget their password can reset it through a one-time email link that is valid for 1 hour.

- Users can update their name, profile photo, password, and reminder settings from their profile.

### FR-02: Digital Capsule Creation

- Users can create a capsule with a title, message, category, cover image, recipient, and opening date.

- The recipient can be the user themselves or another person, added by email address.

- Users can save a capsule as a draft and edit or delete it at any time.

- Sealing a capsule requires all fields to be filled in and a final confirmation.

- Once sealed, the capsule cannot be edited, and its message and photos stay hidden from everyone until it unlocks.

### FR-03: AI Message Generation

- Users can describe their feelings or situation and choose a tone: emotional, motivational, friendly, or inspirational.

- Users can also mention who the message is for and the occasion.

- The system uses OpenAI to write a personalized message based on this input.

- Users can edit the message or generate a new version before saving it to the capsule.

- Each user can generate up to 20 messages per day and can always write a message manually instead.

> **AI example.** *Input: "I have an important exam tomorrow. I'm nervous and afraid of failing." Tone: Motivational. Output (excerpt): "Dear future me, the exam you were so worried about is behind you. Remember how nervous you felt, and how you prepared anyway…"*

### FR-04: Photos and Memories

- Users can upload multiple photos to a capsule while it is still a draft.

- Users can add a caption and a short description to each photo.

- Photos can be JPG, PNG, or WebP, up to 10 MB each, with a maximum of 30 photos per capsule.

- Files that do not meet these rules are rejected with a clear message, while valid photos still upload.

- Photos are stored privately and shown in a gallery when the capsule unlocks.

### FR-05: Future Scheduling and Automatic Unlock

- Users choose an opening date and, optionally, an opening time (hour and minute): any future moment up to 10 years ahead (ADR-0017).

- The opening date and time cannot be changed after the capsule is sealed.

- Sealed capsules show a live countdown until the opening date.

- The capsule unlocks automatically at the opening time on the opening date (midnight when no time is chosen) in the owner's time zone.

- Capsules cannot be opened early, even by changing the date or time on the user's device.

### FR-06: In-App Notifications and Reminders

- The recipient gets an in-app notification when a capsule addressed to them is sealed.

- The owner and recipient get in-app reminders 7 days and 1 day before the opening date.

- The owner and recipient get an in-app notification when the capsule unlocks.

- Notifications appear in a notification list with an unread count and show only the capsule title and opening date, never its message or photos.

- Users can turn off reminders in their profile settings.

### FR-07: Memory Timeline

- After logging in, users see all capsules they created or received, ordered by opening date.

- Each capsule card shows its cover, title, category, status, and countdown.

- Statuses are Draft, Sealed, Upcoming (opening within 30 days), and Unlocked.

- Users can filter capsules by status, category, and whether they created or received them.

- Users can switch between list and grid views and change the sort order, and the app remembers these choices.

## 5. Key User Workflows

### 5.1 Create a Time Capsule

![Log in, select Create Capsule, enter title, category and message, add cover and photos, choose recipient and opening date. If ready to seal, confirm sealing and the capsule appears on the timeline with a countdown; otherwise save as a draft.](assets/prd/media/image1.png "5.1 Create a Time Capsule")

### 5.2 Generate a Message with AI

![Open the message editor, select Write with AI, describe the situation and pick a tone, select Generate and review the preview. If not happy, regenerate or adjust inputs; if happy, use and edit the message, then save the capsule.](assets/prd/media/image2.png "5.2 Generate a Message with AI")

### 5.3 Upload Photos

![Open a draft capsule, select Add Photos and choose images. Invalid files are rejected with a clear message; valid files upload with progress, then the user adds a caption and description and saves the draft.](assets/prd/media/image3.png "5.3 Upload Photos")

### 5.4 Scheduled Unlocking

![Owner seals the capsule, the countdown starts and in-app reminders appear 7 days and 1 day before. When the opening date is reached the system unlocks the capsule, owner and recipient get an in-app notification, open the capsule and view the message and photos.](assets/prd/media/image4.png "5.4 Scheduled Unlocking")

### 5.5 Notifications

![A trigger occurs, the system finds the people to notify, skips reminders the user turned off, otherwise adds an in-app notification; the user sees it in the app and taps it to open the capsule.](assets/prd/media/image5.png "5.5 Notifications")

## 6. Business Rules and System Constraints

### 6.1 Capsule Lifecycle

| **Status** | **Meaning** | **Who can see content** |
|----|----|----|
| **Draft** | Being created; editable | Owner only |
| **Sealed** | Locked until the opening date; shows countdown | Nobody; only title, cover, category, recipient, and opening date are visible |
| **Unlocked** | Opening date reached; read-only | Owner and recipient |

### 6.2 Business Rules

| **ID** | **Area** | **Rule** |
|----|----|----|
| **BR-01** | Ownership | The user who creates a capsule is its only owner. Ownership cannot be transferred. |
| **BR-02** | Ownership | Only the owner can change settings, seal, or delete the capsule. Deleting a sealed or unlocked capsule needs a second confirmation, is permanent, and also removes the recipient's access. |
| **BR-03** | Privacy | All capsules are private: no public links, search, or discovery. Photos are served through access-controlled links that expire after 1 hour. |
| **BR-04** | Privacy | Capsule message and photo content is never included in notifications and is never sent to OpenAI unless the user explicitly submits it in the AI assistant. |
| **BR-05** | Scheduled unlocking | Server time decides unlocking. No one, including the owner, can preview sealed content early. The opening date is fixed once sealed. |
| **BR-06** | Access restrictions | Recipients must sign in with the exact email address the capsule is addressed to. Access is checked by the backend on every request. |
| **BR-07** | AI usage | AI output is a suggestion only; nothing is saved without the user's action. Usage is limited to 20 requests per user per day. |

### 6.3 System Constraints

- AI depends on OpenAI availability and quotas; the capsule flow must work fully without AI.

- Notifications are in-app only and appear when the user next opens the app; there are no notification emails, push notifications, or SMS.

- The MVP is a responsive Flutter web application plus native Android and iOS apps built from the same Flutter codebase, using the same API, database and user accounts. The mobile layout follows `docs/design/demos/04-mobile-app.html` on every platform. Email links open the web app in the browser rather than the native app (App Links / Universal Links need an own domain); native builds use the local API in development and the hosted API (`config/prod.json`) otherwise. Flutter accessibility semantics must be enabled so Playwright tests and screen readers can identify elements.

## 7. Non-Functional Requirements

| **ID** | **Category** | **Requirement** |
|----|----|----|
| **NFR-01** | Security | All traffic uses HTTPS. Passwords are stored only as secure hashes by the backend, and the OpenAI API key stays on the backend. |
| **NFR-02** | Privacy | Access rules on every table and storage bucket let only the owner and recipient see a capsule, and sealed content stays hidden until unlock. |
| **NFR-03** | Performance | Screens load within 3 seconds on a 20 Mbps connection, and 95% of AI requests complete within 15 seconds. |
| **NFR-04** | Responsiveness | Layouts work from 360 px to 1920 px on the latest two versions of Chrome, Safari, Edge, and Firefox, and on Android and iOS phones (portrait, safe areas respected). |

## 8. UI/UX Requirements and Main Screens

> **Visual redesign accepted (30 Nov 2026, [ADR-0014](adr/0014-rose-and-midnight-replaces-soft-rose-and-ivory.md)):** [`docs/design/redesign-design-system.md`](design/redesign-design-system.md) ("Rose & Midnight") gives the look for every screen below, plus a splash screen. It keeps every requirement in this section and in §4–§7. Its § 10 records 25 decisions; none adds product scope.

### 8.1 UI/UX Principles

- A warm, calm visual style that supports the emotional nature of the product, with a consistent colour, typography, and component system.

- Clear status badges (Draft, Sealed, Upcoming, Unlocked) and visible countdowns on every capsule card.

- Confirmation dialogs before irreversible actions such as sealing and deleting.

- Inline validation messages next to the related field, plus loading, empty, and error states on every screen.

### 8.2 Main Screens

| **Screen** | **Purpose** | **Key elements** |
|----|----|----|
| **Landing, Sign up, Log in, Forgot password** | Account access | Value proposition, forms, verification notice, reset flow |
| **Memory Timeline (Home)** | View all capsules | Capsule cards, filters, list/grid toggle, notification bell, Create Capsule button |
| **Create / Edit Capsule** | Build and seal a capsule | Title, category, message editor, cover, photos, recipient, opening date, Save Draft, Seal with confirmation |
| **AI Message Assistant** | Generate a message | Description, tone, recipient, occasion, preview, Regenerate, Use this message |
| **Capsule Details – Locked** | View a sealed capsule | Cover, title, recipient, opening date, countdown |
| **Capsule Details – Unlocked** | Revisit memories | Message and photo gallery with captions |
| **Notifications** | See capsule updates | List of sealed, reminder, and unlock notifications with an unread count; tap to open the capsule |
| **Profile Settings** | Manage account | Name, photo, password, reminder preference, log out |

## 9. Data Requirements

### 9.1 Main Entities

| **Entity** | **Description** | **Key information** |
|----|----|----|
| **User** | A registered account and its profile | Name, email, verification status, profile photo, reminder preference, time zone |
| **Capsule** | A digital time capsule | Owner, title, category, cover image, recipient name and email, opening date, status, sealed and unlocked dates |
| **Message** | Written content inside a capsule | Capsule, author, text, whether AI-assisted, created and updated dates |
| **Photo** | An image attached to a capsule | Capsule, uploader, file reference, caption, description |
| **Capsule Recipient** | The person a capsule is addressed to | Capsule, recipient email, linked user account, first opened date |
| **AI Usage Record** | Tracks the daily AI limit | User, request time, tone (no description or generated text) |
| **Notification** | An in-app notification for a user | User, capsule, type (sealed, reminder, unlocked), created time, read status |

### 9.2 Relationships

- A **User** owns many **Capsules**; each Capsule has one owner and many **Messages** and **Photos**, each written or uploaded by one User.

- Each Capsule has one **Capsule Recipient**, linked to a User account once the recipient signs in with the addressed email.

- **Notifications** link a Capsule to the User notified; **AI Usage Records** belong to a User.
