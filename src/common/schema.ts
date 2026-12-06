import { sql } from 'drizzle-orm';
import { bigint, boolean, check, date, index, integer, pgEnum, pgTable, text, time, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

// Schema contract: TPRD §5. Check constraints are named ck_<table>__<column>__<rule> (ADR-0010).

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** Accounts (replaces auth.users, ADR-0007). */
export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [check('ck_users__email__lowercase', sql`${t.email} = lower(${t.email})`)],
);

export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    avatarPath: text('avatar_path'),
    homeTimeZone: text('home_time_zone').notNull(),
    remindersEnabled: boolean('reminders_enabled').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('ck_profiles__full_name__length', sql`char_length(${t.fullName}) between 1 and 80`),
  ],
);

export const authLinkKind = pgEnum('auth_link_kind', ['verify', 'reset']);

/** Single-use verify (24 h) and reset (1 h) links, stored hashed. */
export const authLinks = pgTable('auth_links', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: authLinkKind('kind').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
});

/** 30-day rotating refresh tokens, stored hashed; a reused retired token revokes the user's sessions. */
export const refreshTokens = pgTable('refresh_tokens', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const capsuleStatus = pgEnum('capsule_status', ['draft', 'sealed']);
export const capsuleCategory = pgEnum('capsule_category', ['personal', 'celebration', 'relationship', 'other']);

export const capsules = pgTable(
  'capsules',
  {
    id: id(),
    // Set by server code only; RESTRICT keeps an Owner from being deleted (BR-01).
    ownerId: uuid('owner_id').notNull().references(() => profiles.id, { onDelete: 'restrict' }),
    title: text('title'),
    category: capsuleCategory('category'),
    customLabel: text('custom_label'),
    coverPath: text('cover_path'),
    openingDate: date('opening_date'),
    openingTime: time('opening_time'), // null = midnight (ADR-0017)
    unlockAt: timestamp('unlock_at', { withTimezone: true }),
    capsuleTimeZone: text('capsule_time_zone'),
    status: capsuleStatus('status').notNull().default('draft'),
    sealedAt: timestamp('sealed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('ck_capsules__title__length', sql`char_length(${t.title}) <= 80`),
    check('ck_capsules__custom_label__length', sql`char_length(${t.customLabel}) <= 30`),
    check('ck_capsules__custom_label__only_other', sql`${t.customLabel} is null or ${t.category} = 'other'`),
    // TPRD §5 seal check: a Sealed row is complete.
    check(
      'ck_capsules__status__sealed_complete',
      sql`${t.status} = 'draft' or (${t.title} is not null and ${t.category} is not null and ${t.coverPath} is not null and ${t.openingDate} is not null
        and ${t.unlockAt} is not null and ${t.capsuleTimeZone} is not null and ${t.sealedAt} is not null and (${t.category} <> 'other' or ${t.customLabel} is not null))`,
    ),
    index('capsules_owner_id_idx').on(t.ownerId),
    index('capsules_status_unlock_at_idx').on(t.status, t.unlockAt),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: id(),
    capsuleId: uuid('capsule_id').notNull().references(() => capsules.id, { onDelete: 'cascade' }),
    // Always the caller, set by server code (spec: Author and uploader are the caller).
    authorId: uuid('author_id').notNull().references(() => profiles.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    aiAssisted: boolean('ai_assisted').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('ck_messages__body__length', sql`char_length(${t.body}) <= 10000`), index('messages_capsule_id_idx').on(t.capsuleId)],
);

/** 1 : 1 with a Capsule; exists once Myself is chosen or a name and email are given. */
export const capsuleRecipients = pgTable(
  'capsule_recipients',
  {
    capsuleId: uuid('capsule_id').primaryKey().references(() => capsules.id, { onDelete: 'cascade' }),
    recipientName: text('recipient_name').notNull(),
    recipientEmail: text('recipient_email').notNull(),
    // Set only by server code when a Sealed Capsule is linked; RESTRICT keeps a Linked Recipient from being deleted.
    recipientUserId: uuid('recipient_user_id').references(() => profiles.id, { onDelete: 'restrict' }),
    linkedAt: timestamp('linked_at', { withTimezone: true }),
    isSelf: boolean('is_self').notNull().default(false),
    firstOpenedAt: timestamp('first_opened_at', { withTimezone: true }),
  },
  (t) => [
    check('ck_capsule_recipients__recipient_name__length', sql`char_length(${t.recipientName}) between 1 and 80`),
    check('ck_capsule_recipients__recipient_email__normalised', sql`${t.recipientEmail} = lower(btrim(${t.recipientEmail}))`),
    index('capsule_recipients_recipient_user_id_idx').on(t.recipientUserId),
    index('capsule_recipients_recipient_email_idx').on(t.recipientEmail),
  ],
);

export const photos = pgTable(
  'photos',
  {
    id: id(),
    capsuleId: uuid('capsule_id').notNull().references(() => capsules.id, { onDelete: 'cascade' }),
    // Always the caller, set by server code; RESTRICT keeps an uploader from being deleted.
    uploaderId: uuid('uploader_id').notNull().references(() => profiles.id, { onDelete: 'restrict' }),
    storagePath: text('storage_path').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    caption: text('caption'),
    description: text('description'),
    createdAt: createdAt(),
  },
  (t) => [
    check('ck_photos__mime_type__allowed', sql`${t.mimeType} in ('image/jpeg', 'image/png', 'image/webp')`),
    check('ck_photos__size_bytes__max', sql`${t.sizeBytes} between 1 and 10485760`),
    check('ck_photos__caption__length', sql`char_length(${t.caption}) <= 150`),
    check('ck_photos__description__length', sql`char_length(${t.description}) <= 500`),
    index('photos_capsule_id_idx').on(t.capsuleId),
  ],
);

/** One row per scheduled-job run; `health` reads the last success per job. No content, ever. */
export const jobRuns = pgTable(
  'job_runs',
  {
    id: id(),
    jobName: text('job_name').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    succeeded: boolean('succeeded'),
  },
  (t) => [index('job_runs_job_name_finished_at_idx').on(t.jobName, t.finishedAt)],
);

export const messageTone = pgEnum('message_tone', ['emotional', 'motivational', 'friendly', 'inspirational']);
export const aiUsageStatus = pgEnum('ai_usage_status', ['reserved', 'used', 'released']);

/** Daily AI Allowance ledger. Never stores the description or the generated text. */
export const aiUsage = pgTable(
  'ai_usage',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    tone: messageTone('tone').notNull(),
    status: aiUsageStatus('status').notNull().default('reserved'),
    createdAt: createdAt(),
  },
  (t) => [index('ai_usage_user_id_created_at_idx').on(t.userId, t.createdAt)],
);

export const notificationType = pgEnum('notification_type', ['sealed', 'reminder_7d', 'reminder_1d', 'unlocked']);

/** In-app only (ADR-0001). No content: the list joins title and Opening Date at read time. */
export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    capsuleId: uuid('capsule_id').notNull().references(() => capsules.id, { onDelete: 'cascade' }),
    type: notificationType('type').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    /** Set once the job has handled it (pushed or skipped), ADR-0019. */
    pushedAt: timestamp('pushed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique('notifications_user_capsule_type_key').on(t.userId, t.capsuleId, t.type),
    index('notifications_user_id_read_at_idx').on(t.userId, t.readAt),
    index('notifications_capsule_id_type_idx').on(t.capsuleId, t.type),
  ],
);

/** Firebase Cloud Messaging tokens of signed-in Android phones (ADR-0019). A token belongs to one account at a time. */
export const deviceTokens = pgTable('device_tokens', {
  token: text('token').primaryKey(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
});
