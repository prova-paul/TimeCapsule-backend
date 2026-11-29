import { Module } from '@nestjs/common';
import { DatabaseModule } from './common/database.js';
import { HealthModule } from './health/health.module.js';

@Module({ imports: [DatabaseModule, HealthModule] })
export class AppModule {}
