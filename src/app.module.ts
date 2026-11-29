import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from './ai/ai.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CapsulesModule } from './capsules/capsules.module.js';
import { AuthGuard } from './common/auth.guard.js';
import { requireEnv } from './common/config.js';
import { DatabaseModule } from './common/database.js';
import { StorageModule } from './common/storage/storage.module.js';
import { HealthModule } from './health/health.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PhotosModule } from './photos/photos.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { ReportingModule } from './reporting/reporting.module.js';

@Module({
  imports: [
    DatabaseModule,
    StorageModule,
    JwtModule.registerAsync({ global: true, useFactory: () => ({ secret: requireEnv('JWT_SECRET'), signOptions: { expiresIn: '15m' } }) }),
    // Per IP, per route, per minute; read per request so ops can tune it without a deploy.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: () => Number(process.env.RATE_LIMIT ?? 10) }]),
    HealthModule,
    ReportingModule,
    AuthModule,
    ProfileModule,
    CapsulesModule,
    PhotosModule,
    AiModule,
    NotificationsModule,
    JobsModule,
    // Jobs run in-process; tests call them directly instead (JOBS_ENABLED=false).
    ...(process.env.JOBS_ENABLED === 'false' ? [] : [ScheduleModule.forRoot()]),
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
