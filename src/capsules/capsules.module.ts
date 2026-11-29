import { Module } from '@nestjs/common';
import { CapsulesService } from './application/capsules.service.js';
import { CapsuleRepository } from './infrastructure/capsule.repository.js';
import { CapsulesController } from './presentation/capsules.controller.js';

@Module({ controllers: [CapsulesController], providers: [CapsulesService, CapsuleRepository] })
export class CapsulesModule {}
