import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CleanupOrphanFilesJob } from './application/cleanup-orphan-files.job.js';
import { CreateRemindersJob } from './application/create-reminders.job.js';
import { NotifyUnlockedCapsulesJob } from './application/notify-unlocked-capsules.job.js';
import { SendPushesJob } from './application/send-pushes.job.js';
import { JobRunner } from './infrastructure/job-runner.js';

@Module({
  imports: [NotificationsModule],
  providers: [JobRunner, CleanupOrphanFilesJob, NotifyUnlockedCapsulesJob, CreateRemindersJob, SendPushesJob],
  exports: [JobRunner],
})
export class JobsModule {}
