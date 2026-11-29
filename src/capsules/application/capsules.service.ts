import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import type { DraftFields } from '../domain/capsule.js';
import { CapsuleRepository } from '../infrastructure/capsule.repository.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Hidden and missing Capsules look the same on every path (ADR-0009).
export const notFound = () => new ApiError(404, 'CAPSULE_NOT_FOUND', 'Capsule not found');
export const notDraft = () => new ApiError(409, 'NOT_DRAFT', "This capsule is already sealed and can't be changed.");

@Injectable()
export class CapsulesService {
  constructor(private readonly capsules: CapsuleRepository) {}

  async create(ownerId: string, fields: DraftFields, message?: string) {
    return this.get(await this.capsules.create(ownerId, fields, message), ownerId);
  }

  async get(id: string, userId: string) {
    const row = UUID.test(id) ? await this.capsules.findOwned(id, userId) : undefined;
    if (!row) throw notFound();
    return row;
  }

  async update(id: string, ownerId: string, fields: DraftFields, message?: string) {
    await this.lockedDraft(id, ownerId, (tx) => this.capsules.updateDraft(tx, id, ownerId, fields, message));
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
