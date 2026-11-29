import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../common/database.js';
import { capsuleRecipients, capsules, messages, profiles, users } from '../../common/schema.js';
import type { DraftFields } from '../domain/capsule.js';

const columns = {
  id: capsules.id,
  status: capsules.status,
  title: capsules.title,
  category: capsules.category,
  customLabel: capsules.customLabel,
  openingDate: capsules.openingDate,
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

  async create(ownerId: string, fields: DraftFields, message: string | undefined) {
    return this.db.transaction(async (tx) => {
      const [{ id }] = await tx.insert(capsules).values({ ...fields, ownerId }).returning({ id: capsules.id });
      if (message !== undefined) await tx.insert(messages).values({ capsuleId: id, authorId: ownerId, body: message });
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

  async updateDraft(tx: Tx, id: string, ownerId: string, fields: DraftFields, message: string | undefined) {
    if (Object.keys(fields).length) await tx.update(capsules).set({ ...fields, updatedAt: sql`now()` }).where(eq(capsules.id, id));
    if (message === undefined) return;
    const [existing] = await tx.select({ id: messages.id }).from(messages).where(eq(messages.capsuleId, id)).orderBy(asc(messages.createdAt)).limit(1);
    if (existing) await tx.update(messages).set({ body: message, updatedAt: sql`now()` }).where(eq(messages.id, existing.id));
    else await tx.insert(messages).values({ capsuleId: id, authorId: ownerId, body: message });
  }

  async setCover(tx: Tx, id: string, coverPath: string) {
    await tx.update(capsules).set({ coverPath, updatedAt: sql`now()` }).where(eq(capsules.id, id));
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
