import { Module } from '@nestjs/common';
import { ClientErrorsController } from './presentation/client-errors.controller.js';

@Module({ controllers: [ClientErrorsController] })
export class ReportingModule {}
