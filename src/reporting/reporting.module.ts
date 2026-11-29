import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ClientErrorsController } from './presentation/client-errors.controller.js';

@Module({ imports: [ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }])], controllers: [ClientErrorsController] })
export class ReportingModule {}
