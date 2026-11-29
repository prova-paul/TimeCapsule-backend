import { Body, Controller, Param, Patch, Post, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { MAX_IMAGE_BYTES } from '../../common/storage/image-type.js';
import { PhotosService } from '../application/photos.service.js';

export class PhotoTextDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(150) caption?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(500) description?: string | null;
}

export class PhotoResponse {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ nullable: true }) caption!: string | null;
  @ApiPropertyOptional({ nullable: true }) description!: string | null;
}

@Controller('capsules/:capsuleId/photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  /** One file per request; the client runs up to 3 in parallel. */
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, caption: { type: 'string' }, description: { type: 'string' } } } })
  @ApiCreatedResponse({ type: PhotoResponse })
  add(
    @Req() req: AuthedRequest,
    @Param('capsuleId') capsuleId: string,
    @Body() body: PhotoTextDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<PhotoResponse> {
    return this.photos.add(capsuleId, req.userId, file, { caption: body.caption ?? undefined, description: body.description ?? undefined });
  }

  @Patch(':photoId')
  @ApiOkResponse({ type: PhotoResponse })
  update(@Req() req: AuthedRequest, @Param('capsuleId') capsuleId: string, @Param('photoId') photoId: string, @Body() body: PhotoTextDto): Promise<PhotoResponse> {
    return this.photos.updateText(capsuleId, photoId, req.userId, body);
  }
}
