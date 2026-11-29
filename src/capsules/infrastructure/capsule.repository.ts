import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { capsuleRecipients, capsules, messages, photos, profiles, users } from '../../common/schema.js';
import type { DraftFields } from '../domain/capsule.js';

const columns = {
  id: capsules.id,
  status: capsules.status,
  title: capsules.title,
  category: capsules.category,
  customLabel: capsules.customLabel,
  openingDate: capsules.openingDate,
  unlockAt: capsules.unlockAt,
  capsuleTimeZone: capsules.capsuleTimeZone,
  sealedAt: capsules.sealedAt,
  coverPath: capsules.coverPath,
  recipientName: capsuleRecipients.recipientName,
  recipientEmail: capsuleRecipients.recipientEmail,
  isSelf: capsuleRecipients.isSelf,
  createdAt: capsules.createdAt,
  updatedAt: capsules.updatedAt,
  // The MVP editor writes one Message per Capsule.
  // Qualified by hand: Drizzle prints bare column names inside sql``.
  message: sql<string | null>`(select m.body from messages m where m.capsule_id = "capsules"."id" order by m.created_at limit 1)`,
};

export type CapsuleRow = Awaited<ReturnType<CapsuleRepository['findOwned']>>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class CapsuleRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findOwned(id: string, ownerId: string) {
    const [row] = await this.db
      .select(columns)
      .from(capsules)
      .leftJoin(capsuleRecipients, eq(capsuleRecipients.capsuleId, capsules.id))
      .where(and(eq(capsules.id, id), eq(capsules.ownerId, ownerId)));
    return row;
  }

  async create(ownerId: string, fields: DraftFields, message: string | undefined, aiAssisted?: boolean) {
    return this.db.transaction(async (tx) => {
      const [{ id }] = await tx.insert(capsules).values({ ...fields, ownerId }).returning({ id: capsules.id });
      if (message !== undefined) await tx.insert(messages).values({ capsuleId: id, authorId: ownerId, body: message, aiAssisted: !!aiAssisted });
      return id;
    });
  }

  /** Locks the Owner's row and runs [change] with its status; undefined when not found. */
  async withOwnedLocked<T>(id: string, ownerId: string, change: (tx: Tx, status: 'draft' | 'sealed') => Promise<T>) {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({ status: capsules.status })
        .from(capsules)
        .where(and(eq(capsules.id, id), eq(capsules.ownerId, ownerId)))
        .for('update');
      return row ? { value: await change(tx, row.status) } : undefined;
    });
  }

  async updateDraft(tx: Tx, id: string, ownerId: string, fields: DraftFields, message: string | undefined, aiAssisted?: boolean) {
    if (Object.keys(fields).length) await tx.update(capsules).set({ ...fields, updatedAt: sql`now()` }).where(eq(capsules.id, id));
    if (message === undefined) return;
    const [existing] = await tx.select({ id: messages.id }).from(messages).where(eq(messages.capsuleId, id)).orderBy(asc(messages.createdAt)).limit(1);
    const assisted = aiAssisted ? { aiAssisted: true } : {};
    if (existing) await tx.update(messages).set({ body: message, updatedAt: sql`now()`, ...assisted }).where(eq(messages.id, existing.id));
    else await tx.insert(messages).values({ capsuleId: id, authorId: ownerId, body: message, ...assisted });
  }

  async setCover(tx: Tx, id: string, coverPath: string) {
    await tx.update(capsules).set({ coverPath, updatedAt: sql`now()` }).where(eq(capsules.id, id));
  }

  /** Everything seal needs, read inside the locked transaction. */
  async sealFacts(tx: Tx, id: string, ownerId: string) {
    const { rows } = await tx.execute<{
      title: string | null; category: string | null; custom_label: string | null; cover_path: string | null; opening_date: string | null;
      has_message: boolean; has_recipient: boolean; is_self: boolean | null; recipient_email: string | null;
      owner_email: string; home_time_zone: string; date_ok: boolean | null;
    }>(sql`
      select c.title, c.category, c.custom_label, c.cover_path, c.opening_date,
             exists (select 1 from messages m where m.capsule_id = c.id and btrim(m.body) <> '') as has_message,
             r.capsule_id is not null as has_recipient, r.is_self, r.recipient_email,
             u.email as owner_email, p.home_time_zone,
             -- Opening Date: today + 1 day to today + 10 years, "today" in the Owner's Home Time Zone (TPRD §7.5).
             c.opening_date between (now() at time zone p.home_time_zone)::date + 1
                                and ((now() at time zone p.home_time_zone)::date + interval '10 years')::date as date_ok
      from capsules c
      join profiles p on p.id = c.owner_id
      join users u on u.id = c.owner_id
      left join capsule_recipients r on r.capsule_id = c.id
      where c.id = ${id} and c.owner_id = ${ownerId}`);
    return rows[0];
  }

  /** Freezes the zone, computes the Unlock Moment (local midnight) and links a known Recipient. */
  async seal(tx: Tx, id: string, ownerId: string) {
    const { rows } = await tx.execute<{ status: string; unlock_at: Date }>(sql`
      update capsules c set status = 'sealed', sealed_at = now(), capsule_time_zone = p.home_time_zone,
             unlock_at = c.opening_date::timestamp at time zone p.home_time_zone, updated_at = now()
      from profiles p where p.id = c.owner_id and c.id = ${id}
      returning c.status, c.unlock_at`);
    // Self-addressed links the Owner; otherwise an account already verified with that email (TPRD §6.2).
    await tx.execute(sql`
      update capsule_recipients r set recipient_user_id = coalesce(
               case when r.is_self then ${ownerId}::uuid end,
               (select u.id from users u where u.email = r.recipient_email and u.email_verified_at is not null)),
             linked_at = now()
      where r.capsule_id = ${id}
        and (r.is_self or exists (select 1 from users u where u.email = r.recipient_email and u.email_verified_at is not null))`);
    return rows[0];
  }

  async photos(capsuleId: string) {
    return this.db
      .select({ id: photos.id, caption: photos.caption, description: photos.description, storagePath: photos.storagePath })
      .from(photos)
      .where(eq(photos.capsuleId, capsuleId))
      .orderBy(asc(photos.createdAt), asc(photos.id));
  }

  async owner(ownerId: string) {
    const [row] = await this.db
      .select({ name: profiles.fullName, email: users.email })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .where(eq(profiles.id, ownerId));
    return row;
  }

  async setRecipient(tx: Tx, capsuleId: string, r: { name: string; email: string; isSelf: boolean }) {
    const values = { recipientName: r.name, recipientEmail: r.email, isSelf: r.isSelf };
    await tx.insert(capsuleRecipients).values({ capsuleId, ...values }).onConflictDoUpdate({ target: capsuleRecipients.capsuleId, set: values });
  }

  async clearRecipient(tx: Tx, capsuleId: string) {
    await tx.delete(capsuleRecipients).where(eq(capsuleRecipients.capsuleId, capsuleId));
  }

  async delete(tx: Tx, id: string) {
    await tx.delete(capsules).where(eq(capsules.id, id));
  }
}
