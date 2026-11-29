import { Module } from '@nestjs/common';
import { RecipientLinking } from './application/recipient-linking.js';
import { NotificationRepository } from './infrastructure/notification.repository.js';
import { NotificationsController } from './presentation/notifications.controller.js';

@Module({ controllers: [NotificationsController], providers: [RecipientLinking, NotificationRepository], exports: [RecipientLinking] })
export class NotificationsModule {}
