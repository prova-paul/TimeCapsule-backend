import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { capsules, photos } from '../../common/schema.js';

@Injectable()
export class PhotoRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async capsuleStatusForOwner(capsuleId: string, ownerId: string) {
    const [row] = await this.db.select({ status: capsules.status }).from(capsules).where(and(eq(capsules.id, capsuleId), eq(capsules.ownerId, ownerId)));
    return row?.status;
  }

  /** The photos_limit trigger locks the Capsule and enforces Draft-only and the 30-Photo limit. */
  async insert(row: typeof photos.$inferInsert) {
    await this.db.insert(photos).values(row);
  }

  async updateText(capsuleId: string, photoId: string, patch: { caption?: string | null; description?: string | null }) {
    const [row] = await this.db
      .update(photos)
      .set(patch)
      .where(and(eq(photos.id, photoId), eq(photos.capsuleId, capsuleId)))
      .returning({ id: photos.id, caption: photos.caption, description: photos.description });
    return row;
  }

  async count(capsuleId: string) {
    const [{ n }] = await this.db.select({ n: sql<number>`count(*)::int` }).from(photos).where(eq(photos.capsuleId, capsuleId));
    return n;
  }
}
