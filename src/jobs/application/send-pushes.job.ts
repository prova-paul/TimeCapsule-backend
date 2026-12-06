import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { inArray, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { deviceTokens } from '../../common/schema.js';
import { PushSender, type Push } from '../../notifications/domain/push-sender.js';
import { JobRunner } from '../infrastructure/job-runner.js';

const TITLES: Record<string, string> = {
  sealed: 'A capsule was sealed for you',
  reminder_7d: 'Opens in 7 days',
  reminder_1d: 'Opens tomorrow',
};

/**
 * Every minute: each new Notification is pushed once to its person's phones (ADR-0019). `unlocked` is only marked:
 * the phone alerts at the Unlock Moment by itself (ADR-0018). Marked before sending, so a crash skips rather than repeats.
 */
@Injectable()
export class SendPushesJob {
  constructor(
    private readonly runner: JobRunner,
    @Inject(DB) private readonly db: Database,
    private readonly push: PushSender,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'send-pushes' })
  run() {
    return this.runner.run('send-pushes', async () => {
      const { rows } = await this.db.execute<{ type: string; capsule_id: string; title: string; opens: string; tokens: string[] }>(sql`
        with due as (
          update notifications set pushed_at = now() where pushed_at is null returning user_id, capsule_id, type
        )
        select due.type::text, due.capsule_id, c.title, to_char(c.opening_date, 'FMDD Mon YYYY') as opens,
               array_agg(d.token order by d.token) as tokens
        from due
        join capsules c on c.id = due.capsule_id
        join device_tokens d on d.user_id = due.user_id
        where due.type <> 'unlocked'
        group by due.user_id, due.type, due.capsule_id, c.title, c.opening_date
        order by due.type`);
      for (const r of rows) {
        const push: Push = { title: TITLES[r.type], body: `"${r.title}" opens on ${r.opens}`, data: { capsuleId: r.capsule_id, type: r.type } };
        const dead = await this.push.send(r.tokens, push);
        if (dead.length) await this.db.delete(deviceTokens).where(inArray(deviceTokens.token, dead));
      }
    });
  }
}
