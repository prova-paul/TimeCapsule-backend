import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import { TimeZones } from '../../common/time-zones.js';
import { ProfileRepository, type ProfilePatch } from '../infrastructure/profile.repository.js';

@Injectable()
export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly zones: TimeZones,
  ) {}

  async get(userId: string) {
    const profile = await this.profiles.find(userId);
    if (!profile) throw new ApiError(401, 'SESSION_EXPIRED', 'Please log in again.');
    return profile;
  }

  /** A Home Time Zone change only affects Capsules sealed later; sealed ones keep their own zone. */
  async update(userId: string, patch: ProfilePatch) {
    if (patch.homeTimeZone !== undefined && !(await this.zones.isKnown(patch.homeTimeZone))) {
      throw new ApiError(400, 'VALIDATION', 'Unknown time zone', { fields: ['homeTimeZone'] });
    }
    await this.profiles.update(userId, { ...patch, fullName: patch.fullName?.trim() });
    return this.get(userId);
  }
}
