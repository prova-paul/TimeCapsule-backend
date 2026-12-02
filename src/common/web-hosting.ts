import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { apiPrefix } from './config.js';
import { filesOrigin } from './storage/r2-file-storage.js';

/**
 * Hosting without a domain (ADR-0016): the web app and the API share one origin, so the
 * SameSite=Strict refresh cookie keeps working. The API moves under /api; everything else is the app.
 */
export function serveWebApp(app: NestExpressApplication, webDir: string) {
  const dir = resolve(webDir);
  const prefix = apiPrefix();
  app.setGlobalPrefix(prefix.slice(1));
  const isApi = (req: Request) => req.path === prefix || req.path.startsWith(`${prefix}/`);

  // The same headers the web build ships in _headers (TPRD §9); the API is 'self' now, files come from the bucket's host.
  const r2 = filesOrigin();
  const headers = readFileSync(join(dir, '_headers'), 'utf8')
    .split('\n')
    .filter((line) => /^\s+\S+:/.test(line))
    .map((line) => {
      const [name, ...value] = line.trim().split(':');
      return [name, value.join(':').replaceAll('__API_ORIGIN__', '').replaceAll('__R2_ORIGIN__', r2).replace(/ +/g, ' ').replaceAll(' ;', ';').trim()] as const;
    });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isApi(req)) for (const [name, value] of headers) res.setHeader(name, value);
    next();
  });
  app.useStaticAssets(dir);
  // Deep links (/verify?token=…, /capsules/1) are app routes: answer with the app, never for /api.
  app.use((req: Request, res: Response, next: NextFunction) => (req.method === 'GET' && !isApi(req) ? res.sendFile(join(dir, 'index.html')) : next()));
}
