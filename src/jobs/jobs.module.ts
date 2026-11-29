import { Module } from '@nestjs/common';
import { CleanupOrphanFilesJob } from './application/cleanup-orphan-files.job.js';
import { JobRunner } from './infrastructure/job-runner.js';

@Module({ providers: [JobRunner, CleanupOrphanFilesJob], exports: [JobRunner] })
export class JobsModule {}
