import { Module } from '@nestjs/common';
import { PhotosService } from './application/photos.service.js';
import { PhotoRepository } from './infrastructure/photo.repository.js';
import { PhotosController } from './presentation/photos.controller.js';

@Module({ controllers: [PhotosController], providers: [PhotosService, PhotoRepository] })
export class PhotosModule {}
