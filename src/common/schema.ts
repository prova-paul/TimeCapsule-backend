import { sql } from 'drizzle-orm';
import { boolean, check, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
