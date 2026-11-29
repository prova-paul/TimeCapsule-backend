import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import { TimeZones } from '../../common/time-zones.js';
import { FileStorage } from '../../common/storage/file-storage.js';
import { requireImage } from '../../common/storage/image-type.js';
import { ProfileRepository, type ProfilePatch } from '../infrastructure/profile.repository.js';

@Injectable()
export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly zones: TimeZones,
    private readonly storage: FileStorage,
  ) {}

  async get(userId: string) {
    const profile = await this.profiles.find(userId);
    if (!profile) throw new ApiError(401, 'SESSION_EXPIRED', 'Please log in again.');
    const { avatarPath, ...rest } = profile;
    return { ...rest, avatarUrl: avatarPath ? await this.storage.signedGetUrl(avatarPath) : null };
  }

  /** A Home Time Zone change only affects Capsules sealed later; sealed ones keep their own zone. */
  async update(userId: string, patch: ProfilePatch) {
    if (patch.homeTimeZone !== undefined && !(await this.zones.isKnown(patch.homeTimeZone))) {
      throw new ApiError(400, 'VALIDATION', 'Unknown time zone', { fields: ['homeTimeZone'] });
    }
    await this.profiles.update(userId, { ...patch, fullName: patch.fullName?.trim() });
    return this.get(userId);
  }

  async uploadAvatar(userId: string, file: Express.Multer.File | undefined) {
    const image = requireImage(file);
    const key = `avatars/${userId}/avatar.${image.ext}`;
    await this.storage.put(key, image.body, image.contentType);
    await this.profiles.setAvatar(userId, key);
    return this.get(userId);
  }

  /** Strangers, Drafts and Pending Recipients get the same 404 as a missing avatar. */
  async avatarUrl(viewerId: string, targetId: string) {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const path = UUID.test(targetId) ? await this.profiles.visibleAvatarPath(viewerId, targetId) : undefined;
    if (!path) throw new ApiError(404, 'NOT_FOUND', 'No avatar');
    return { url: await this.storage.signedGetUrl(path) };
  }
}
