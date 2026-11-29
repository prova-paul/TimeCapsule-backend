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
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .where(eq(profiles.id, userId));
    return row;
  }

  async update(userId: string, patch: ProfilePatch) {
    await this.db.update(profiles).set({ ...patch, updatedAt: sql`now()` }).where(eq(profiles.id, userId));
  }
}
