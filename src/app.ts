import { INestApplication, Type, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';
import { ApiError } from './common/api-error.js';
import { ErrorFilter } from './common/error.filter.js';
import { initReporting } from './common/reporting.js';
import { serveWebApp } from './common/web-hosting.js';

/** Global wiring shared by the server and the tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  // Only the app's own origins; unset means no browser origin is allowed.
  app.enableCors({ origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean), credentials: true });
  (app as unknown as NestExpressApplication).set('trust proxy', 1); // Render's proxy; rate limits key on the real client IP
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) =>
        new ApiError(400, 'VALIDATION', 'Check the highlighted fields', { fields: errors.map((e) => e.property) }),
    }),
  );
  app.useGlobalFilters(new ErrorFilter());
  if (process.env.WEB_DIR) serveWebApp(app as unknown as NestExpressApplication, process.env.WEB_DIR);
  return app;
}

export async function createApp(module: Type = AppModule) {
  initReporting();
  return configureApp(await NestFactory.create<NestExpressApplication>(module));
}
