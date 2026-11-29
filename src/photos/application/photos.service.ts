import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import { FileStorage } from '../../common/storage/file-storage.js';
import { requireImage } from '../../common/storage/image-type.js';
import { PhotoRepository } from '../infrastructure/photo.repository.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError(404, 'CAPSULE_NOT_FOUND', 'Capsule not found');
const notDraft = () => new ApiError(409, 'NOT_DRAFT', "This capsule is already sealed and can't be changed.");
export const limitReached = () => new ApiError(400, 'PHOTO_LIMIT_REACHED', 'Limit of 30 photos reached');

@Injectable()
export class PhotosService {
  constructor(
    private readonly photos: PhotoRepository,
    private readonly storage: FileStorage,
  ) {}

  private async requireOwnedDraft(capsuleId: string, ownerId: string) {
    const status = UUID.test(capsuleId) ? await this.photos.capsuleStatusForOwner(capsuleId, ownerId) : undefined;
    if (!status) throw notFound();
    if (status !== 'draft') throw notDraft();
  }

  /** Re-checks everything the client did (ADR-0008); the row insert is the race-free limit check. */
  async add(capsuleId: string, uploaderId: string, file: Express.Multer.File | undefined, text: { caption?: string; description?: string }) {
    await this.requireOwnedDraft(capsuleId, uploaderId);
    const image = requireImage(file);
    if ((await this.photos.count(capsuleId)) >= 30) throw limitReached();
    const id = randomUUID();
    const storagePath = `photos/${capsuleId}/${id}.${image.ext}`;
    await this.storage.put(storagePath, image.body, image.contentType);
    try {
      await this.photos.insert({ id, capsuleId, uploaderId, storagePath, mimeType: image.contentType, sizeBytes: image.body.length, ...text });
    } catch (e) {
      await this.storage.delete(storagePath); // spec: Failed row insert cleans up its file
      throw e;
    }
    return { id, caption: text.caption ?? null, description: text.description ?? null };
  }

  async updateText(capsuleId: string, photoId: string, ownerId: string, patch: { caption?: string | null; description?: string | null }) {
    await this.requireOwnedDraft(capsuleId, ownerId);
    const row = UUID.test(photoId) ? await this.photos.updateText(capsuleId, photoId, patch) : undefined;
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Photo not found');
    return row;
  }
}
