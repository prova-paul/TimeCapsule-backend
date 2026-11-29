import { Controller, Get, Req } from '@nestjs/common';
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger';
import { ApiError } from '../../common/api-error.js';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { ProfileRepository } from '../infrastructure/profile.repository.js';

export class ProfileResponse {
  @ApiProperty() fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty() homeTimeZone!: string;
  @ApiProperty() remindersEnabled!: boolean;
}

@Controller('profile')
export class ProfileController {
  constructor(private readonly profiles: ProfileRepository) {}

  @Get()
  @ApiOkResponse({ type: ProfileResponse })
  async me(@Req() req: AuthedRequest): Promise<ProfileResponse> {
    const profile = await this.profiles.find(req.userId);
    if (!profile) throw new ApiError(401, 'SESSION_EXPIRED', 'Please log in again.');
    return profile;
  }
}
