import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { JobRunner } from '../infrastructure/job-runner.js';

/**
 * Every minute: one `unlocked` Notification for the Owner and the Linked Recipient (one row when
 * Self-addressed). Reads capsules, never writes them; access never waits for this job (ADR-0002).
 */
@Injectable()
export class NotifyUnlockedCapsulesJob {
  constructor(
    private readonly runner: JobRunner,
    @Inject(DB) private readonly db: Database,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'notify-unlocked-capsules' })
  run() {
    return this.runner.run('notify-unlocked-capsules', async () => {
      await this.db.execute(sql`
        insert into notifications (user_id, capsule_id, type)
        select who.user_id, c.id, 'unlocked'
        from capsules c
        join capsule_recipients r on r.capsule_id = c.id
        cross join lateral (values (c.owner_id), (r.recipient_user_id)) as who(user_id)
        where c.status = 'sealed' and c.unlock_at <= now() and who.user_id is not null
        on conflict do nothing`);
    });
  }
}
