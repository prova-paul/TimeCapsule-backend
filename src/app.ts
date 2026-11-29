import { Type, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ErrorFilter } from './common/error.filter.js';
import { initReporting } from './common/reporting.js';

export async function createApp(module: Type = AppModule) {
  initReporting();
  const app = await NestFactory.create<NestExpressApplication>(module, {
    // Only the app's own origins; unset means no browser origin is allowed.
    cors: { origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean), credentials: true },
  });
  app.set('trust proxy', 1); // Render's proxy; rate limits key on the real client IP
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new ErrorFilter());
  return app;
}
