import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { authLinks, profiles, refreshTokens, users } from '../../common/schema.js';

type LinkKind = 'verify' | 'reset';

@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async isKnownTimeZone(zone: string) {
    const { rows } = await this.db.execute(sql`select 1 from pg_timezone_names where name = ${zone}`);
    return rows.length > 0;
  }

  async findUserByEmail(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    return user;
  }

  /** Creates the account and its profile together. */
  async createUser(input: { email: string; passwordHash: string; fullName: string; timeZone: string }) {
    return this.db.transaction(async (tx) => {
      const [user] = await tx.insert(users).values({ email: input.email, passwordHash: input.passwordHash }).returning();
      await tx.insert(profiles).values({ id: user.id, fullName: input.fullName, homeTimeZone: input.timeZone });
      return user;
    });
  }

  async updateSignUp(userId: string, passwordHash: string, fullName: string, timeZone: string) {
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
      await tx.update(profiles).set({ fullName, homeTimeZone: timeZone, updatedAt: sql`now()` }).where(eq(profiles.id, userId));
    });
  }

  async createLink(userId: string, kind: LinkKind, tokenHash: string, validFor: '24 hours' | '1 hour') {
    await this.db.insert(authLinks).values({ userId, kind, tokenHash, expiresAt: sql`now() + ${validFor}::interval` });
  }

  async findLiveLink(kind: LinkKind, tokenHash: string) {
    const [link] = await this.db
      .select({ userId: authLinks.userId, passwordHash: users.passwordHash })
      .from(authLinks)
      .innerJoin(users, eq(users.id, authLinks.userId))
      .where(and(eq(authLinks.kind, kind), eq(authLinks.tokenHash, tokenHash), isNull(authLinks.usedAt), gt(authLinks.expiresAt, sql`now()`)));
    return link;
  }

  async setPassword(userId: string, passwordHash: string) {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, userId));
  }

  /** Marks a live link used and returns its user, or undefined if missing, used or expired. */
  async useLink(kind: LinkKind, tokenHash: string) {
    const [link] = await this.db
      .update(authLinks)
      .set({ usedAt: sql`now()` })
      .where(and(eq(authLinks.kind, kind), eq(authLinks.tokenHash, tokenHash), isNull(authLinks.usedAt), gt(authLinks.expiresAt, sql`now()`)))
      .returning({ userId: authLinks.userId });
    return link?.userId;
  }

  async markVerified(userId: string) {
    await this.db.update(users).set({ emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` }).where(eq(users.id, userId));
  }

  async addRefreshToken(userId: string, tokenHash: string) {
    await this.db.insert(refreshTokens).values({ userId, tokenHash, expiresAt: sql`now() + interval '30 days'` });
  }

  async findRefreshToken(tokenHash: string) {
    const [row] = await this.db
      .select({ id: refreshTokens.id, userId: refreshTokens.userId, revokedAt: refreshTokens.revokedAt, live: sql<boolean>`${refreshTokens.expiresAt} > now()`,
        // Another tab may have just rotated it; that is not theft.
        justRotated: sql<boolean>`coalesce(${refreshTokens.revokedAt} > now() - interval '30 seconds', false)`,
      })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash));
    return row;
  }

  /** Revokes one live token; false if it was already revoked (a concurrent rotation). */
  async revokeRefreshToken(id: string) {
    const rows = await this.db.update(refreshTokens).set({ revokedAt: sql`now()` }).where(and(eq(refreshTokens.id, id), isNull(refreshTokens.revokedAt))).returning({ id: refreshTokens.id });
    return rows.length > 0;
  }

  async revokeAllRefreshTokens(userId: string) {
    await this.db.update(refreshTokens).set({ revokedAt: sql`now()` }).where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}
