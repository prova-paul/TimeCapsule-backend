import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { profiles, users } from '../../common/schema.js';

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
}
