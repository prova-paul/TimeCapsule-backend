import { Module } from '@nestjs/common';
import { DatabaseModule } from './common/database.js';
import { HealthModule } from './health/health.module.js';
import { ReportingModule } from './reporting/reporting.module.js';

@Module({ imports: [DatabaseModule, HealthModule, ReportingModule] })
export class AppModule {}
