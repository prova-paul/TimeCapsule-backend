# TimeCapsule

A private web app where people write messages and save photos into **Capsules** that stay sealed until a chosen future date, for themselves or for someone else.

## People

**Owner**:
The user who created a **Capsule**. Every Capsule has exactly one Owner, and ownership never changes.
_Avoid_: Creator, author, sender

**Recipient**:
The person a **Capsule** is addressed to, identified by name and email. May be the **Owner** themselves (a **Self-addressed Capsule**).
_Avoid_: Receiver, addressee, member

**Linked Recipient**:
A **Recipient** whose email matches a verified account, so that account can see the **Capsule**.
_Avoid_: Registered recipient

**Pending Recipient**:
A **Recipient** whose email does not yet match any verified account. They cannot see anything until they sign up with that exact email.
_Avoid_: Guest, invitee

## Capsules

**Capsule**:
A titled collection of one **Message** and optional **Photos**, addressed to one **Recipient** and locked until its **Opening Date**.
_Avoid_: Time capsule entry, memory, post

**Message**:
The written letter inside a **Capsule**, typed by the **Owner** or started from a **Generation**. In the MVP a Capsule has one; the data model allows more.
_Avoid_: Note, content, text

**Photo**:
An image added to a **Draft** with an optional caption and description, shown in the Capsule's gallery once it is **Unlocked**.
_Avoid_: Attachment, media, picture

**Timeline**:
The home screen listing every **Capsule** a user owns or receives, ordered by **Opening Date**.
_Avoid_: Feed, dashboard, home list

**Category**:
One of four fixed kinds of **Capsule**: Personal, Celebration, Relationship or Other. Used for filtering the **Timeline**.
_Avoid_: Tag, type, theme

**Custom Label**:
A short name the **Owner** writes when the **Category** is Other, shown on the Capsule card in place of "Other". It never becomes a **Category** of its own.
_Avoid_: Custom category, tag

**Draft**:
A **Capsule** still being written. Only its **Owner** can see or change it.
_Avoid_: Unsaved capsule, in progress

**Sealing**:
The **Owner**'s one-way, confirmed act that turns a complete **Draft** into a **Sealed** Capsule and fixes its **Opening Date** and **Capsule Time Zone**.
_Avoid_: Locking, sending, publishing

**Sealed**:
A **Capsule** after **Sealing**. It can no longer be changed. Before its **Unlock Moment**, nobody (the **Owner** included) can see its **Message** or **Photos**.
_Avoid_: Locked, scheduled

**Upcoming**:
A **Sealed** Capsule whose **Unlock Moment** is within 30 days. A way of displaying it, not a separate state.
_Avoid_: Opening soon

**Unlocked**:
A **Sealed** Capsule whose **Unlock Moment** has passed. Its content is readable by the **Owner** and the **Linked Recipient**. Always worked out from time, never set by anyone.
_Avoid_: Opened, released, delivered

**Self-addressed Capsule**:
A **Capsule** whose **Recipient** is its own **Owner**, chosen with "Myself". A Capsule addressed to someone else can never use the Owner's own email.
_Avoid_: Personal capsule, note to self

## Time

**Opening Date**:
The calendar date the **Owner** chooses for a **Capsule** to open, with an optional **Opening Time**; together any future moment up to 10 years ahead. Fixed once the Capsule is **Sealed**.
_Avoid_: Unlock date, delivery date, open date

**Home Time Zone**:
The time zone saved on a user's profile, which they can change. It decides which "today" is used to check an **Opening Date** and becomes the **Capsule Time Zone** when they seal.
_Avoid_: Local time, device time zone

**Capsule Time Zone**:
The **Owner**'s **Home Time Zone** as it was at the moment of **Sealing**, frozen onto the **Capsule**. Later changes to the Home Time Zone never move it.
_Avoid_: Owner time zone

**Opening Time**:
The optional hour and minute on the **Opening Date** (24-hour HH:MM); none means midnight (ADR-0017).
_Avoid_: Unlock time

**Unlock Moment**:
The **Opening Date** at its **Opening Time** (midnight when none) in the **Capsule Time Zone**: the exact instant the **Capsule**'s content becomes visible.
_Avoid_: Unlock time, release time

## AI assistance

**Generation**:
One draft **Message** written by the AI assistant from the user's description and tone. A suggestion only: it becomes part of a **Capsule** only when the user chooses to use it.
_Avoid_: AI message, AI request, completion

**Daily AI Allowance**:
The 20 successful **Generations** a user may make per calendar day in their **Home Time Zone**. Failed or timed-out attempts do not use it up.
_Avoid_: Quota, credits, rate limit

## Notifications

**Notification**:
An in-app item telling a user about a **Capsule** event (Sealed, Reminder or Unlocked). It shows only the Capsule's title and **Opening Date**, never its **Message** or **Photos**.
_Avoid_: Alert, message, email

**Reminder**:
A **Notification** sent 7 days and 1 day before the **Unlock Moment** to the **Owner** and **Linked Recipient**, unless they have turned Reminders off.
_Avoid_: Countdown alert, nudge

## Sharing

**Invite Message**:
Text the **Owner** copies and sends themselves to tell a **Pending Recipient** that a **Capsule** is waiting. It contains only a generic sign-up link and never any Capsule content, and the Owner can copy it again at any time from the Capsule's page. TimeCapsule itself never contacts a Recipient outside the app.
_Avoid_: Invitation email, notification

**Catch-up Notification**:
The single unread **Notification** a **Pending Recipient** receives per **Capsule** when they become a **Linked Recipient**: Sealed if the Capsule is still locked, Unlocked if its **Unlock Moment** has passed. Missed **Reminders** are never replayed.
_Avoid_: Backfill, welcome notification
