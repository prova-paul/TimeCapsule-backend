import { Body, Controller, Get, Param, Patch, Put, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MAX_IMAGE_BYTES } from '../../common/storage/image-type.js';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { TimeZones } from '../../common/time-zones.js';
import { ProfileService } from '../application/profile.service.js';

export class ProfileResponse {
  @ApiProperty() fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty() homeTimeZone!: string;
  @ApiProperty() remindersEnabled!: boolean;
  @ApiPropertyOptional({ nullable: true, description: '1-hour pre-signed URL' }) avatarUrl!: string | null;
}

export class AvatarResponse {
  @ApiProperty() url!: string;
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

  @Put('profile/avatar')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOkResponse({ type: ProfileResponse })
  uploadAvatar(@Req() req: AuthedRequest, @UploadedFile() file?: Express.Multer.File): Promise<ProfileResponse> {
    return this.profiles.uploadAvatar(req.userId, file);
  }

  @Get('users/:id/avatar')
  @ApiOkResponse({ type: AvatarResponse })
  avatar(@Req() req: AuthedRequest, @Param('id') id: string): Promise<AvatarResponse> {
    return this.profiles.avatarUrl(req.userId, id);
  }

  @Get('time-zones')
  @ApiOkResponse({ type: [String] })
  timeZones(): Promise<string[]> {
    return this.zones.list();
  }
}
