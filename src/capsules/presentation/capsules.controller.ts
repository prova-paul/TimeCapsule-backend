import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsEmail, IsIn, IsNumberString, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { MAX_IMAGE_BYTES } from '../../common/storage/image-type.js';
import { CapsulesService } from '../application/capsules.service.js';
import { CATEGORIES, type Category } from '../domain/capsule.js';

/** The only fields a client may send; anything else (owner, status, unlock time) is refused. */
export class DraftDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(80) title?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsIn(CATEGORIES) category?: Category | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(30) customLabel?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsDateString({ strict: true }) openingDate?: string | null;
  /** HH:MM, 24-hour; null = midnight (ADR-0017). */
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openingTime?: string | null;
  @IsOptional() @IsString() @MaxLength(10_000) message?: string;
  /** True when the Message came from the AI assistant; sticky once set. */
  @IsOptional() @IsBoolean() aiAssisted?: boolean;
}

/** Myself, or Someone else with name and email. Nothing else is writable (link columns are server-only). */
export class RecipientDto {
  @IsOptional() @IsBoolean() isSelf?: boolean;
  @ValidateIf((o: RecipientDto) => o.isSelf !== true)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MinLength(1) @MaxLength(80)
  recipientName?: string;
  @ValidateIf((o: RecipientDto) => o.isSelf !== true)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsEmail() @MaxLength(254)
  recipientEmail?: string;
}

export class PermanentDeleteDto {
  @IsOptional() @IsBoolean() confirmPermanent?: boolean;
}

export class RecipientResponse {
  @ApiProperty() isSelf!: boolean;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ nullable: true, description: 'Owner only (G-7)' }) email!: string | null;
}

export class DraftPhotoResponse {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ nullable: true }) caption!: string | null;
  @ApiPropertyOptional({ nullable: true }) description!: string | null;
  @ApiProperty({ description: '1-hour pre-signed URL' }) url!: string;
}

export class CapsuleResponse {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['draft', 'sealed'] }) status!: string;
  @ApiPropertyOptional({ nullable: true }) title!: string | null;
  @ApiPropertyOptional({ enum: CATEGORIES, nullable: true }) category!: string | null;
  @ApiPropertyOptional({ nullable: true }) customLabel!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date' }) openingDate!: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'HH:MM; null = midnight' }) openingTime!: string | null;
  @ApiPropertyOptional({ nullable: true }) unlockAt!: Date | null;
  @ApiPropertyOptional({ nullable: true }) capsuleTimeZone!: string | null;
  @ApiPropertyOptional({ nullable: true }) sealedAt!: Date | null;
  @ApiPropertyOptional({ nullable: true }) message!: string | null;
  @ApiPropertyOptional({ nullable: true, description: '1-hour pre-signed URL' }) coverUrl!: string | null;
  @ApiPropertyOptional({ type: RecipientResponse, nullable: true }) recipient!: RecipientResponse | null;
  @ApiProperty({ type: [DraftPhotoResponse] }) photos!: DraftPhotoResponse[];
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiProperty() isOwner!: boolean;
  @ApiProperty({ description: 'For the Invite Message' }) ownerName!: string;
  @ApiProperty({ description: 'Sealed and past the Unlock Moment, by the database clock' }) unlocked!: boolean;
}

export class SealResponse {
  @ApiProperty({ enum: ['sealed'] }) status!: string;
  @ApiProperty() unlockAt!: Date;
}

const split = ({ message, aiAssisted, ...fields }: DraftDto) => [fields, message, aiAssisted] as const;

@Controller('capsules')
export class CapsulesController {
  constructor(private readonly capsules: CapsulesService) {}

  @Post()
  @ApiCreatedResponse({ type: CapsuleResponse })
  create(@Req() req: AuthedRequest, @Body() body: DraftDto): Promise<CapsuleResponse> {
    return this.capsules.create(req.userId, ...split(body));
  }

  @Get(':id')
  @ApiOkResponse({ type: CapsuleResponse })
  get(@Req() req: AuthedRequest, @Param('id') id: string): Promise<CapsuleResponse> {
    return this.capsules.get(id, req.userId);
  }

  @Patch(':id')
  @ApiOkResponse({ type: CapsuleResponse })
  update(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: DraftDto): Promise<CapsuleResponse> {
    return this.capsules.update(id, req.userId, ...split(body));
  }

  @Post(':id/recipient')
  @HttpCode(200)
  @ApiOkResponse({ type: CapsuleResponse })
  setRecipient(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: RecipientDto): Promise<CapsuleResponse> {
    return this.capsules.setRecipient(id, req.userId, body);
  }

  @Post(':id/seal')
  @HttpCode(200)
  @ApiOkResponse({ type: SealResponse })
  seal(@Req() req: AuthedRequest, @Param('id') id: string): Promise<SealResponse> {
    return this.capsules.seal(id, req.userId);
  }

  /** Permanent delete of any of the Owner's Capsules, Sealed included, after a second confirmation. */
  @Post(':id/delete-permanently')
  @HttpCode(204)
  @ApiNoContentResponse()
  async deletePermanently(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: PermanentDeleteDto) {
    await this.capsules.deletePermanently(id, req.userId, body?.confirmPermanent);
  }

  /** Called by the client on the first view after unlock (spec: First opened is recorded). */
  @Post(':id/opened')
  @HttpCode(204)
  @ApiNoContentResponse()
  async opened(@Req() req: AuthedRequest, @Param('id') id: string) {
    await this.capsules.markOpened(id, req.userId);
  }

  @Put(':id/cover')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOkResponse({ type: CapsuleResponse })
  setCover(@Req() req: AuthedRequest, @Param('id') id: string, @UploadedFile() file?: Express.Multer.File): Promise<CapsuleResponse> {
    return this.capsules.setCover(id, req.userId, file);
  }

  @Delete(':id/recipient')
  @HttpCode(204)
  @ApiNoContentResponse()
  async clearRecipient(@Req() req: AuthedRequest, @Param('id') id: string) {
    await this.capsules.clearRecipient(id, req.userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  async delete(@Req() req: AuthedRequest, @Param('id') id: string) {
    await this.capsules.deleteDraft(id, req.userId);
  }
}

export class TimelineQueryDto {
  @IsOptional() @IsIn(['draft', 'sealed', 'upcoming', 'unlocked']) status?: 'draft' | 'sealed' | 'upcoming' | 'unlocked';
  /** Custom Labels filter under "other". */
  @IsOptional() @IsIn(CATEGORIES) category?: Category;
  @IsOptional() @IsIn(['created', 'received']) role?: 'created' | 'received';
  @IsOptional() @IsIn(['soonest', 'recent']) sort?: 'soonest' | 'recent';
  @IsOptional() @IsNumberString({ no_symbols: true }) cursor?: string;
}

export class TimelineItem {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ nullable: true }) title!: string | null;
  @ApiPropertyOptional({ enum: CATEGORIES, nullable: true }) category!: string | null;
  @ApiPropertyOptional({ nullable: true }) customLabel!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date' }) openingDate!: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'HH:MM; null = midnight' }) openingTime!: string | null;
  @ApiPropertyOptional({ nullable: true }) unlockAt!: Date | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty({ enum: ['created', 'received'] }) role!: string;
  @ApiProperty({ enum: ['draft', 'sealed', 'upcoming', 'unlocked'] }) displayStatus!: string;
  @ApiPropertyOptional({ nullable: true, description: '1-hour pre-signed URL' }) coverUrl!: string | null;
  @ApiPropertyOptional({ nullable: true, description: "The Owner's name on a received Capsule; null on my own" }) senderName!: string | null;
  @ApiProperty({ description: 'Unlocked, I am its Recipient, and I have not opened it yet' }) readyToOpen!: boolean;
  @ApiPropertyOptional({ nullable: true }) sealedAt!: Date | null;
}

export class TimelineCounts {
  @ApiProperty() draft!: number;
  @ApiProperty() sealed!: number;
  @ApiProperty() upcoming!: number;
  @ApiProperty() unlocked!: number;
}

export class TimelinePage {
  @ApiProperty({ type: [TimelineItem] }) items!: TimelineItem[];
  @ApiPropertyOptional({ nullable: true }) nextCursor!: string | null;
  @ApiProperty({ type: TimelineCounts, description: 'Per Display Status for the same Category and role filters, ignoring the status filter' })
  counts!: TimelineCounts;
}

@Controller('timeline')
export class TimelineController {
  constructor(private readonly capsules: CapsulesService) {}

  @Get()
  @ApiOkResponse({ type: TimelinePage })
  list(@Req() req: AuthedRequest, @Query() { cursor, ...q }: TimelineQueryDto): Promise<TimelinePage> {
    return this.capsules.timeline(req.userId, q, cursor);
  }
}

export class ServerTime {
  @ApiProperty() now!: Date;
}

/** The client keeps offset = serverNow − deviceNow for countdowns (spec: Countdown from a server-time offset). */
@Controller('server-time')
export class ServerTimeController {
  constructor(private readonly capsules: CapsulesService) {}

  @Get()
  @ApiOkResponse({ type: ServerTime })
  now(): Promise<ServerTime> {
    return this.capsules.serverTime();
  }
}
