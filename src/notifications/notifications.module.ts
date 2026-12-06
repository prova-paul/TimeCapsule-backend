import { Module } from '@nestjs/common';
import { RecipientLinking } from './application/recipient-linking.js';
import { PushSender } from './domain/push-sender.js';
import { FirebasePushSender } from './infrastructure/firebase-push-sender.js';
import { NotificationRepository } from './infrastructure/notification.repository.js';
import { NotificationsController } from './presentation/notifications.controller.js';

@Module({
  controllers: [NotificationsController],
  providers: [RecipientLinking, NotificationRepository, { provide: PushSender, useFactory: () => new FirebasePushSender() }],
  exports: [RecipientLinking, PushSender],
})
export class NotificationsModule {}
