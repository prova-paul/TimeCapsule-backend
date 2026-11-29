import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { TimeZones } from '../../common/time-zones.js';
import { ProfileService } from '../application/profile.service.js';

export class ProfileResponse {
  @ApiProperty() fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty() homeTimeZone!: string;
  @ApiProperty() remindersEnabled!: boolean;
}

/** Only these fields are writable; email is not (spec: Editable profile). */
export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) fullName?: string;
  @IsOptional() @IsBoolean() remindersEnabled?: boolean;
  @IsOptional() @IsString() @MaxLength(64) homeTimeZone?: string;
}

@Controller()
export class ProfileController {
  constructor(
    private readonly profiles: ProfileService,
    private readonly zones: TimeZones,
  ) {}

  @Get('profile')
  @ApiOkResponse({ type: ProfileResponse })
  me(@Req() req: AuthedRequest): Promise<ProfileResponse> {
    return this.profiles.get(req.userId);
  }

  @Patch('profile')
  @ApiOkResponse({ type: ProfileResponse })
  update(@Req() req: AuthedRequest, @Body() body: UpdateProfileDto): Promise<ProfileResponse> {
    return this.profiles.update(req.userId, body);
  }

  @Get('time-zones')
  @ApiOkResponse({ type: [String] })
  timeZones(): Promise<string[]> {
    return this.zones.list();
  }
}
