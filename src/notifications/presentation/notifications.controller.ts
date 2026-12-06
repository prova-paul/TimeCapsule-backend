import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiQuery } from '@nestjs/swagger';
import { ApiError } from '../../common/api-error.js';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { NotificationRepository, PAGE_SIZE } from '../infrastructure/notification.repository.js';

export class NotificationItem {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['sealed', 'reminder_7d', 'reminder_1d', 'unlocked'] }) type!: string;
  @ApiProperty() capsuleId!: string;
  @ApiPropertyOptional({ nullable: true }) title!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date' }) openingDate!: string | null;
  @ApiProperty() read!: boolean;
  @ApiProperty() createdAt!: Date;
}

export class NotificationPage {
  @ApiProperty({ type: [NotificationItem] }) items!: NotificationItem[];
  @ApiPropertyOptional({ nullable: true }) nextCursor!: string | null;
}

export class UnreadCount {
  @ApiProperty() count!: number;
}

export class DeviceDto {
  @ApiProperty({ description: 'Firebase Cloud Messaging token of this phone' })
  @IsString()
  @Length(1, 4096)
  token!: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const encode = (n: { createdAt: Date; id: string }) => `${n.createdAt.toISOString()}|${n.id}`;
function decode(cursor?: string) {
  const [ts, id] = cursor?.split('|') ?? [];
  const createdAt = new Date(ts);
  return cursor && UUID.test(id ?? '') && !Number.isNaN(createdAt.getTime()) ? { createdAt, id } : undefined;
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationRepository) {}

  @Get()
  @ApiQuery({ name: 'cursor', required: false })
  @ApiOkResponse({ type: NotificationPage })
  async list(@Req() req: AuthedRequest, @Query('cursor') cursor?: string): Promise<NotificationPage> {
    const rows = await this.notifications.page(req.userId, decode(cursor));
    const items = rows.slice(0, PAGE_SIZE);
    return { items, nextCursor: rows.length > PAGE_SIZE ? encode(items.at(-1)!) : null };
  }

  @Get('unread-count')
  @ApiOkResponse({ type: UnreadCount })
  async unread(@Req() req: AuthedRequest): Promise<UnreadCount> {
    return { count: await this.notifications.unreadCount(req.userId) };
  }

  @Post(':id/read')
  @HttpCode(204)
  @ApiNoContentResponse()
  async read(@Req() req: AuthedRequest, @Param('id') id: string) {
    if (!UUID.test(id) || !(await this.notifications.markRead(req.userId, id))) throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
  }

  /** Android app after sign-in: pushes for this account go to this phone (ADR-0019). */
  @Post('devices')
  @HttpCode(204)
  @ApiNoContentResponse()
  async addDevice(@Req() req: AuthedRequest, @Body() dto: DeviceDto) {
    await this.notifications.addDevice(req.userId, dto.token);
  }

  /** Before log out: this phone stops getting this account's pushes. */
  @Delete('devices/:token')
  @HttpCode(204)
  @ApiNoContentResponse()
  async removeDevice(@Req() req: AuthedRequest, @Param('token') token: string) {
    await this.notifications.removeDevice(req.userId, token);
  }
}
