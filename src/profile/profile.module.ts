import { Module } from '@nestjs/common';
import { ProfileService } from './application/profile.service.js';
import { ProfileRepository } from './infrastructure/profile.repository.js';
import { ProfileController } from './presentation/profile.controller.js';

@Module({ controllers: [ProfileController], providers: [ProfileService, ProfileRepository] })
export class ProfileModule {}
