import { Module } from '@nestjs/common';
import { ProfileRepository } from './infrastructure/profile.repository.js';
import { ProfileController } from './presentation/profile.controller.js';

@Module({ controllers: [ProfileController], providers: [ProfileRepository] })
export class ProfileModule {}
