import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, or, sql } from 'drizzle-orm';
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
  openingTime: sql<string | null>`to_char("capsules"."opening_time", 'HH24:MI')`,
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

export interface TimelineQuery {
  status?: 'draft' | 'sealed' | 'upcoming' | 'unlocked';
  category?: string;
  role?: 'created' | 'received';
  sort?: 'soonest' | 'recent';
}
export type TimelineRow = {
  id: string; title: string | null; category: string | null; customLabel: string | null; openingDate: string | null; openingTime: string | null;
  unlockAt: Date | null; coverPath: string | null; createdAt: Date; role: 'created' | 'received';
  displayStatus: 'draft' | 'sealed' | 'upcoming' | 'unlocked'; senderName: string | null; readyToOpen: boolean; sealedAt: Date | null;
};

export type CapsuleRow = Awaited<ReturnType<CapsuleRepository['findForMember']>>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class CapsuleRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * CapsuleAccess (ADR-0009): the Owner, or the Linked Recipient of a non-draft Capsule.
   * `canRead` is can_read_content: (owner AND draft) OR (member AND sealed AND now() >= unlock_at), database clock only.
   */
  async findForMember(id: string, userId: string) {
    const [row] = await this.db
      .select({
        ...columns,
        isOwner: sql<boolean>`${capsules.ownerId} = ${userId}`,
        ownerName: sql<string>`(select p.full_name from profiles p where p.id = "capsules"."owner_id")`,
        unlocked: sql<boolean>`${capsules.status} = 'sealed' and now() >= ${capsules.unlockAt}`,
        canRead: sql<boolean>`(${capsules.ownerId} = ${userId} and ${capsules.status} = 'draft') or (${capsules.status} = 'sealed' and now() >= ${capsules.unlockAt})`,
      })
      .from(capsules)
      .leftJoin(capsuleRecipients, eq(capsuleRecipients.capsuleId, capsules.id))
      .where(and(
        eq(capsules.id, id),
        or(eq(capsules.ownerId, userId), and(eq(capsules.status, 'sealed'), eq(capsuleRecipients.recipientUserId, userId))),
      ));
    return row;
  }

  /** Sets first_opened_at once, for the Recipient only and only after the Unlock Moment (G-3). */
  async markOpened(id: string, userId: string) {
    await this.db.execute(sql`
      update capsule_recipients r set first_opened_at = now()
      from capsules c
      where c.id = r.capsule_id and r.capsule_id = ${id} and r.recipient_user_id = ${userId}
        and r.first_opened_at is null and c.status = 'sealed' and now() >= c.unlock_at`);
  }

  /** Every stored object of a Capsule: cover and Photos. */
  async fileKeys(id: string) {
    const { rows } = await this.db.execute<{ key: string }>(sql`
      select cover_path as key from capsules where id = ${id} and cover_path is not null
      union all select storage_path from photos where capsule_id = ${id}`);
    return rows.map((r) => r.key);
  }

  async serverNow() {
    const { rows } = await this.db.execute<{ now: Date }>(sql`select now() as now`);
    return rows[0].now;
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
             -- Any future moment up to 10 years ahead, in the Owner's Home Time Zone (TPRD §7.5, ADR-0017).
             (c.opening_date + coalesce(c.opening_time, time '00:00'))::timestamp at time zone p.home_time_zone > now()
               and c.opening_date <= ((now() at time zone p.home_time_zone)::date + interval '10 years')::date as date_ok
      from capsules c
      join profiles p on p.id = c.owner_id
      join users u on u.id = c.owner_id
      left join capsule_recipients r on r.capsule_id = c.id
      where c.id = ${id} and c.owner_id = ${ownerId}`);
    return rows[0];
  }

  /** Freezes the zone and computes the Unlock Moment (Opening Date + Time, local; midnight when no time). */
  async seal(tx: Tx, id: string) {
    const { rows } = await tx.execute<{ status: string; unlock_at: Date }>(sql`
      update capsules c set status = 'sealed', sealed_at = now(), capsule_time_zone = p.home_time_zone,
             unlock_at = (c.opening_date + coalesce(c.opening_time, time '00:00'))::timestamp at time zone p.home_time_zone, updated_at = now()
      from profiles p where p.id = c.owner_id and c.id = ${id}
      returning c.status, c.unlock_at`);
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

  /**
   * Timeline contents (spec: memory-timeline): Capsules the user owns plus non-draft Capsules they receive.
   * Display status uses the database clock only (ADR-0002, ADR-0009).
   */
  /** Every Capsule the user may list, with role, sender and Display Status from the database clock. */
  private members(userId: string) {
    return sql`
        select c.id, c.title, c.category, c.custom_label as "customLabel", to_char(c.opening_date, 'YYYY-MM-DD') as "openingDate", to_char(c.opening_time, 'HH24:MI') as "openingTime",
               c.unlock_at as "unlockAt", c.sealed_at as "sealedAt", c.cover_path as "coverPath", c.created_at as "createdAt", c.opening_date, c.created_at,
               case when c.owner_id = ${userId} then 'created' else 'received' end as role,
               case when c.owner_id = ${userId} then null
                    else (select p.full_name from profiles p where p.id = c.owner_id) end as "senderName",
               case when c.status = 'draft' then 'draft'
                    when now() >= c.unlock_at then 'unlocked'
                    when c.unlock_at - now() <= interval '30 days' then 'upcoming'
                    else 'sealed' end as "displayStatus",
               coalesce(c.status = 'sealed' and now() >= c.unlock_at and r.recipient_user_id = ${userId} and r.first_opened_at is null, false) as "readyToOpen"
        from capsules c
        left join capsule_recipients r on r.capsule_id = c.id
        where c.owner_id = ${userId} or (c.status = 'sealed' and r.recipient_user_id = ${userId})`;
  }

  private matches(q: TimelineQuery) {
    return sql`(${q.category ?? null}::text is null or c.category::text = ${q.category ?? null})
        and (${q.role ?? null}::text is null or c.role = ${q.role ?? null})`;
  }

  async timeline(userId: string, q: TimelineQuery, offset: number, limit: number) {
    const order = q.sort === 'recent'
      ? sql`c.created_at desc, c.id`
      : sql`c.opening_date asc nulls last, c.created_at desc, c.id`;
    const { rows } = await this.db.execute<TimelineRow>(sql`
      select * from (${this.members(userId)}) c
      where (${q.status ?? null}::text is null or c."displayStatus" = ${q.status ?? null})
        and ${this.matches(q)}
      order by ${order}
      offset ${offset} limit ${limit}`);
    return rows;
  }

  /** Per Display Status, for the same Category and role filters; the status filter is ignored. */
  async timelineCounts(userId: string, q: TimelineQuery) {
    const { rows } = await this.db.execute<{ displayStatus: string; n: number }>(sql`
      select c."displayStatus", count(*)::int as n from (${this.members(userId)}) c
      where ${this.matches(q)}
      group by c."displayStatus"`);
    const counts = { draft: 0, sealed: 0, upcoming: 0, unlocked: 0 };
    for (const r of rows) counts[r.displayStatus as keyof typeof counts] = r.n;
    return counts;
  }

  async delete(tx: Tx, id: string) {
    await tx.delete(capsules).where(eq(capsules.id, id));
  }
}
