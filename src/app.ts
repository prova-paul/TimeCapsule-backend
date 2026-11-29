import { Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ErrorFilter } from './common/error.filter.js';

export async function createApp(module: Type = AppModule) {
  const app = await NestFactory.create(module, {
    // Only the app's own origins; unset means no browser origin is allowed.
    cors: { origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean), credentials: true },
  });
  app.useGlobalFilters(new ErrorFilter());
  return app;
}
