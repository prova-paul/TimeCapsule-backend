import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import { FileStorage } from '../../common/storage/file-storage.js';
import { RecipientLinking } from '../../notifications/application/recipient-linking.js';
import { requireImage } from '../../common/storage/image-type.js';
import type { DraftFields } from '../domain/capsule.js';
import { CapsuleRepository, type CapsuleRow, type TimelineQuery } from '../infrastructure/capsule.repository.js';

const PAGE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Hidden and missing Capsules look the same on every path (ADR-0009).
export const notFound = () => new ApiError(404, 'CAPSULE_NOT_FOUND', 'Capsule not found');
export const notDraft = () => new ApiError(409, 'NOT_DRAFT', "This capsule is already sealed and can't be changed.");


@Injectable()
export class CapsulesService {
  constructor(
    private readonly capsules: CapsuleRepository,
    private readonly storage: FileStorage,
    private readonly linking: RecipientLinking,
  ) {}

  private async toResponse({ recipientName, recipientEmail, isSelf, coverPath, canRead, message, ...rest }: NonNullable<CapsuleRow>) {
    // can_read_content gates Photos too: URLs are signed only after this check, never before the Unlock Moment.
    const photos = canRead ? await this.capsules.photos(rest.id) : [];
    return {
      ...rest,
      message: canRead ? message : null, // can_read_content: server time alone decides

      photos: await Promise.all(photos.map(async ({ storagePath, ...p }) => ({ ...p, url: await this.storage.signedGetUrl(storagePath) }))),
      coverUrl: coverPath ? await this.storage.signedGetUrl(coverPath) : null,
      // G-7: a Linked Recipient sees the name only; the Owner sees name and email.
      recipient: recipientEmail === null ? null : { isSelf: !!isSelf, name: recipientName!, email: rest.isOwner ? recipientEmail : null },
    };
  }

  async create(ownerId: string, fields: DraftFields, message?: string, aiAssisted?: boolean) {
    return this.get(await this.capsules.create(ownerId, fields, message, aiAssisted), ownerId);
  }

  async get(id: string, userId: string) {
    const row = UUID.test(id) ? await this.capsules.findForMember(id, userId) : undefined;
    if (!row) throw notFound();
    return this.toResponse(row);
  }

  /** Myself takes the Owner's name and email; Someone else may not be the Owner (D-21). */
  async setRecipient(id: string, ownerId: string, input: { isSelf?: boolean; recipientName?: string; recipientEmail?: string }) {
    const owner = (await this.capsules.owner(ownerId))!;
    const recipient = input.isSelf
      ? { name: owner.name, email: owner.email, isSelf: true }
      : { name: input.recipientName!.trim(), email: input.recipientEmail!.trim().toLowerCase(), isSelf: false };
    if (!recipient.isSelf && recipient.email === owner.email) {
      throw new ApiError(400, 'RECIPIENT_IS_OWNER', "That's your own email. Choose 'Myself' instead.", { fields: ['recipientEmail'] });
    }
    await this.lockedDraft(id, ownerId, (tx) => this.capsules.setRecipient(tx, id, recipient));
    return this.get(id, ownerId);
  }

  /** Upload through the API (ADR-0008): Owner + Draft first, then type, store, and record. */
  async setCover(id: string, ownerId: string, file: Express.Multer.File | undefined) {
    if ((await this.get(id, ownerId)).status !== 'draft') throw notDraft();
    const image = requireImage(file);
    const key = `covers/${id}/cover.${image.ext}`;
    await this.storage.put(key, image.body, image.contentType);
    try {
      await this.lockedDraft(id, ownerId, (tx) => this.capsules.setCover(tx, id, key));
    } catch (e) {
      await this.storage.delete(key); // no row points at it (spec: Failed row insert cleans up its file)
      throw e;
    }
    return this.get(id, ownerId);
  }

  /** One locked transaction: Owner + Draft, completeness, own email, date, then seal and link (TPRD §7.2). */
  async seal(id: string, ownerId: string) {
    let sealed: { status: string; unlock_at: Date } | undefined;
    await this.lockedDraft(id, ownerId, async (tx) => {
      const f = (await this.capsules.sealFacts(tx, id, ownerId))!;
      const missing = [
        !f.title?.trim() && 'title',
        !f.has_message && 'message',
        !f.category && 'category',
        f.category === 'other' && !f.custom_label?.trim() && 'customLabel',
        !f.cover_path && 'cover',
        !f.has_recipient && 'recipient',
        !f.opening_date && 'openingDate',
      ].filter((x): x is string => !!x).sort();
      if (missing.length) throw new ApiError(400, 'MISSING_FIELDS', 'Fill in the missing fields', { fields: missing });
      if (!f.is_self && f.recipient_email === f.owner_email) {
        throw new ApiError(400, 'RECIPIENT_IS_OWNER', "That's your own email. Choose 'Myself' instead.", { fields: ['recipientEmail'] });
      }
      if (!f.date_ok) {
        throw new ApiError(400, 'INVALID_OPENING_DATE', 'Choose a future date and time, up to 10 years ahead.', { fields: ['openingDate'] });
      }
      sealed = await this.capsules.seal(tx, id);
      await this.linking.linkForSeal(tx, id, ownerId);
    });
    return { status: sealed!.status, unlockAt: sealed!.unlock_at };
  }

  /** 20 cards per page; the cursor is the next offset (shortcut: offset paging, switch to keyset if Timelines grow large). */
  async timeline(userId: string, q: TimelineQuery, cursor?: string) {
    const offset = cursor ? Number(cursor) : 0;
    const rows = await this.capsules.timeline(userId, q, offset, PAGE + 1);
    const items = await Promise.all(rows.slice(0, PAGE).map(async (r) => ({
      id: r.id, title: r.title, category: r.category, customLabel: r.customLabel, openingDate: r.openingDate, openingTime: r.openingTime,
      unlockAt: r.unlockAt, createdAt: r.createdAt, role: r.role, displayStatus: r.displayStatus, senderName: r.senderName, readyToOpen: r.readyToOpen, sealedAt: r.sealedAt,
      coverUrl: r.coverPath ? await this.storage.signedGetUrl(r.coverPath) : null,
    })));
    const counts = await this.capsules.timelineCounts(userId, q);
    return { items, nextCursor: rows.length > PAGE ? String(offset + PAGE) : null, counts };
  }

  /** Members only (same 404 otherwise); a no-op for the Owner of someone else's Capsule or before unlock. */
  async markOpened(id: string, userId: string) {
    await this.get(id, userId);
    await this.capsules.markOpened(id, userId);
  }

  /**
   * Permanent delete (BR-02, G-10): Owner only (others get the same 404), second confirmation required,
   * files first, then the row so child rows and Notifications cascade. Safe to retry: missing files are not an error.
   */
  async deletePermanently(id: string, userId: string, confirmPermanent?: boolean) {
    const row = UUID.test(id) ? await this.capsules.findForMember(id, userId) : undefined;
    if (!row?.isOwner) throw notFound();
    if (confirmPermanent !== true) throw new ApiError(400, 'CONFIRMATION_REQUIRED', 'Confirm the permanent delete.');
    for (const key of await this.capsules.fileKeys(id)) await this.storage.delete(key);
    await this.capsules.withOwnedLocked(id, userId, (tx) => this.capsules.delete(tx, id));
  }

  serverTime() {
    return this.capsules.serverNow().then((now) => ({ now }));
  }

  async clearRecipient(id: string, ownerId: string) {
    await this.lockedDraft(id, ownerId, (tx) => this.capsules.clearRecipient(tx, id));
  }

  async update(id: string, ownerId: string, fields: DraftFields, message?: string, aiAssisted?: boolean) {
    await this.lockedDraft(id, ownerId, (tx) => this.capsules.updateDraft(tx, id, ownerId, fields, message, aiAssisted));
    return this.get(id, ownerId);
  }

  /** Only Drafts are deleted this way; their files go with the daily orphan cleanup. */
  async deleteDraft(id: string, ownerId: string) {
    await this.lockedDraft(id, ownerId, (tx) => this.capsules.delete(tx, id));
  }

  private async lockedDraft(id: string, ownerId: string, change: Parameters<CapsuleRepository['withOwnedLocked']>[2]) {
    if (!UUID.test(id)) throw notFound();
    const result = await this.capsules.withOwnedLocked(id, ownerId, async (tx, status) => {
      if (status !== 'draft') throw notDraft();
      return change(tx, status);
    });
    if (!result) throw notFound();
  }
}
