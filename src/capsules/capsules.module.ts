import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CapsulesService } from './application/capsules.service.js';
import { CapsuleRepository } from './infrastructure/capsule.repository.js';
import { CapsulesController, TimelineController } from './presentation/capsules.controller.js';

@Module({ imports: [NotificationsModule], controllers: [CapsulesController, TimelineController], providers: [CapsulesService, CapsuleRepository] })
export class CapsulesModule {}
