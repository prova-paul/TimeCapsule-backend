import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { aiUsage } from '../../common/schema.js';
import { DAILY_AI_ALLOWANCE, type Tone } from '../domain/message-generator.js';

// "Today" starts at midnight in the user's Home Time Zone (D-07).
const usedToday = (userId: string) => sql`
  select count(*)::int as n from ai_usage a join profiles p on p.id = a.user_id
  where a.user_id = ${userId}
    and a.created_at >= date_trunc('day', now() at time zone p.home_time_zone) at time zone p.home_time_zone
    and (a.status = 'used' or (a.status = 'reserved' and a.created_at > now() - interval '60 seconds'))`;

@Injectable()
export class AiUsageRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Race-free: one lock per user while counting (D-08). Returns the reservation id, or undefined at the limit. */
  async reserve(userId: string, tone: Tone) {
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('ai:' || ${userId}))`);
      const { rows } = await tx.execute<{ n: number }>(usedToday(userId));
      if (rows[0].n >= DAILY_AI_ALLOWANCE) return undefined;
      const [row] = await tx.insert(aiUsage).values({ userId, tone }).returning({ id: aiUsage.id });
      return row.id;
    });
  }

  async finish(id: number, status: 'used' | 'released') {
    await this.db.update(aiUsage).set({ status }).where(eq(aiUsage.id, id));
  }

  async remaining(userId: string) {
    const { rows } = await this.db.execute<{ n: number }>(usedToday(userId));
    return Math.max(0, DAILY_AI_ALLOWANCE - rows[0].n);
  }
}
