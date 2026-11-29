import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { profiles, users } from '../../common/schema.js';

export type ProfilePatch = Partial<{ fullName: string; remindersEnabled: boolean; homeTimeZone: string }>;

@Injectable()
export class ProfileRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async find(userId: string) {
    const [row] = await this.db
      .select({
        fullName: profiles.fullName,
        email: users.email,
        homeTimeZone: profiles.homeTimeZone,
        remindersEnabled: profiles.remindersEnabled,
        avatarPath: profiles.avatarPath,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .where(eq(profiles.id, userId));
    return row;
  }

  async update(userId: string, patch: ProfilePatch) {
    await this.db.update(profiles).set({ ...patch, updatedAt: sql`now()` }).where(eq(profiles.id, userId));
  }

  async setAvatar(userId: string, avatarPath: string) {
    await this.db.update(profiles).set({ avatarPath, updatedAt: sql`now()` }).where(eq(profiles.id, userId));
  }

  /** The avatar path if [viewer] may see [target]'s: themself, or the two sides of a non-draft, linked Capsule. */
  async visibleAvatarPath(viewerId: string, targetId: string) {
    const { rows } = await this.db.execute<{ avatar_path: string | null }>(sql`
      select p.avatar_path from profiles p
      where p.id = ${targetId}
        and (p.id = ${viewerId} or exists (
          select 1 from capsules c join capsule_recipients r on r.capsule_id = c.id
          where c.status <> 'draft' and r.recipient_user_id is not null
            and ((c.owner_id = ${viewerId} and r.recipient_user_id = ${targetId})
              or (c.owner_id = ${targetId} and r.recipient_user_id = ${viewerId}))))`);
    return rows[0]?.avatar_path ?? undefined;
  }
}
