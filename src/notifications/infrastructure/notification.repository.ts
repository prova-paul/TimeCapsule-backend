import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { capsules, deviceTokens, notifications } from '../../common/schema.js';

export const PAGE_SIZE = 20; // G-5

@Injectable()
export class NotificationRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Newest first; [after] is the last (createdAt, id) of the previous page. */
  async page(userId: string, after?: { createdAt: Date; id: string }) {
    return this.db
      .select({
        id: notifications.id,
        type: notifications.type,
        capsuleId: notifications.capsuleId,
        title: capsules.title,
        openingDate: capsules.openingDate,
        read: sql<boolean>`${notifications.readAt} is not null`,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .innerJoin(capsules, eq(capsules.id, notifications.capsuleId))
      .where(
        and(
          eq(notifications.userId, userId),
          after
            ? or(lt(notifications.createdAt, after.createdAt), and(eq(notifications.createdAt, after.createdAt), lt(notifications.id, after.id)))
            : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(PAGE_SIZE + 1);
  }

  async unreadCount(userId: string) {
    const [{ n }] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return n;
  }

  async markRead(userId: string, id: string) {
    const rows = await this.db
      .update(notifications)
      .set({ readAt: sql`coalesce(${notifications.readAt}, now())` })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning({ id: notifications.id });
    return rows.length > 0;
  }

  /** The phone now belongs to [userId]: whoever signed in last gets its pushes (ADR-0019). */
  async addDevice(userId: string, token: string) {
    await this.db.insert(deviceTokens).values({ userId, token }).onConflictDoUpdate({ target: deviceTokens.token, set: { userId } });
  }

  async removeDevice(userId: string, token: string) {
    await this.db.delete(deviceTokens).where(and(eq(deviceTokens.token, token), eq(deviceTokens.userId, userId)));
  }
}
