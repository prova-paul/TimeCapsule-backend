import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { JobRunner } from '../infrastructure/job-runner.js';

/**
 * Every 15 minutes: reminder_7d / reminder_1d for the Owner and the Linked Recipient with Reminders on,
 * only before the Unlock Moment, and never for a mark that passed before that person gained access
 * (sealed_at for the Owner, linked_at for the Recipient). Missed Reminders are never replayed.
 */
@Injectable()
export class CreateRemindersJob {
  constructor(
    private readonly runner: JobRunner,
    @Inject(DB) private readonly db: Database,
  ) {}

  @Cron('*/15 * * * *', { name: 'create-reminders' })
  run() {
    return this.runner.run('create-reminders', async () => {
      await this.db.execute(sql`
        insert into notifications (user_id, capsule_id, type)
        select who.user_id, c.id, mark.type::notification_type
        from capsules c
        join capsule_recipients r on r.capsule_id = c.id
        cross join lateral (values (c.owner_id, c.sealed_at), (r.recipient_user_id, r.linked_at)) as who(user_id, access_at)
        join profiles p on p.id = who.user_id and p.reminders_enabled
        cross join lateral (values ('reminder_7d', interval '7 days'), ('reminder_1d', interval '1 day')) as mark(type, before)
        where c.status = 'sealed'
          and now() < c.unlock_at
          and now() >= c.unlock_at - mark.before
          -- the 1-day window owns its own reminder; the 7-day one is only for the week before it
          and (mark.type = 'reminder_1d' or now() < c.unlock_at - interval '1 day')
          and who.access_at <= c.unlock_at - mark.before
        on conflict do nothing`);
    });
  }
}
