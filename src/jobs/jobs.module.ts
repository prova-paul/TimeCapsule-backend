import { Module } from '@nestjs/common';
import { CleanupOrphanFilesJob } from './application/cleanup-orphan-files.job.js';
import { CreateRemindersJob } from './application/create-reminders.job.js';
import { NotifyUnlockedCapsulesJob } from './application/notify-unlocked-capsules.job.js';
import { JobRunner } from './infrastructure/job-runner.js';

@Module({ providers: [JobRunner, CleanupOrphanFilesJob, NotifyUnlockedCapsulesJob, CreateRemindersJob], exports: [JobRunner] })
export class JobsModule {}
