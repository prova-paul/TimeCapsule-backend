import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Exact-email linking (TPRD §6.2) and the notifications it creates. Never for Drafts. */
@Injectable()
export class RecipientLinking {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** At sealing: Myself links the Owner; otherwise an already verified account. Linked others get `sealed`. */
  async linkForSeal(tx: Tx, capsuleId: string, ownerId: string) {
    await tx.execute(sql`
      update capsule_recipients r set recipient_user_id = coalesce(
               case when r.is_self then ${ownerId}::uuid end,
               (select u.id from users u where u.email = r.recipient_email and u.email_verified_at is not null)),
             linked_at = now()
      where r.capsule_id = ${capsuleId}
        and (r.is_self or exists (select 1 from users u where u.email = r.recipient_email and u.email_verified_at is not null))`);
    // D-03: no sealed notification for a Self-addressed Capsule.
    await tx.execute(sql`
      insert into notifications (user_id, capsule_id, type)
      select recipient_user_id, capsule_id, 'sealed' from capsule_recipients
      where capsule_id = ${capsuleId} and recipient_user_id is not null and not is_self
      on conflict do nothing`);
  }

  /** At verification: links every sealed Capsule addressed to exactly this email, with one catch-up each (D-02). */
  async linkVerifiedUser(userId: string) {
    await this.db.execute(sql`
      with linked as (
        update capsule_recipients r set recipient_user_id = u.id, linked_at = now()
        from users u, capsules c
        where u.id = ${userId} and u.email_verified_at is not null and r.recipient_email = u.email
          and r.recipient_user_id is null and c.id = r.capsule_id and c.status <> 'draft'
        returning r.capsule_id, r.recipient_user_id, r.is_self, c.unlock_at)
      insert into notifications (user_id, capsule_id, type)
      select recipient_user_id, capsule_id, (case when now() >= unlock_at then 'unlocked' else 'sealed' end)::notification_type
      from linked where not is_self
      on conflict do nothing`);
  }
}
