import { Controller, Get, INestApplication, Logger, Module } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createApp } from '../src/app.js';
import { ApiError } from '../src/common/api-error.js';
import { Public } from '../src/common/auth.guard.js';

// Test-only routes that throw, to drive the global error filter.
@Public()
@Controller('test-errors')
class ThrowingController {
  @Get('crash')
  crash() {
    throw new Error('secret internal detail');
  }

  @Get('db-crash')
  dbCrash() {
    throw new Error('Failed query: select secret', { cause: Object.assign(new Error('column "x" does not exist'), { code: '42703' }) });
  }

  @Get('api-error')
  apiError() {
    throw new ApiError(400, 'MISSING_FIELDS', 'Add a cover', ['cover']);
  }
}

@Module({ imports: [AppModule], controllers: [ThrowingController] })
class TestModule {}

describe('API skeleton', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.CORS_ORIGINS = 'https://app.example.test';
    app = await createApp(TestModule);
    await app.init();
  });

  afterAll(() => app.close());

  it('health answers after reaching the database', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect([200, 503]).toContain(res.status); // job freshness is covered in health.spec.ts
    expect(res.body.status).toMatch(/^(ok|stale)$/);
  });

  it('unknown route returns the one error shape', async () => {
    const res = await request(app.getHttpServer()).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('unexpected error returns 500 INTERNAL and hides its message', async () => {
    const res = await request(app.getHttpServer()).get('/test-errors/crash');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });

  it('a database error logs its SQLSTATE code, never its message', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const res = await request(app.getHttpServer()).get('/test-errors/db-crash');
    const line = String(log.mock.calls[0]?.[0]);
    log.mockRestore();
    expect(res.status).toBe(500);
    expect(line).toContain('SQLSTATE 42703');
    expect(line).not.toContain('does not exist');
  });

  it('ApiError keeps its code and details', async () => {
    const res = await request(app.getHttpServer()).get('/test-errors/api-error');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { code: 'MISSING_FIELDS', message: 'Add a cover', details: ['cover'] } });
  });

  it('CORS allows the app origin only', async () => {
    const ok = await request(app.getHttpServer()).get('/health').set('Origin', 'https://app.example.test');
    expect(ok.headers['access-control-allow-origin']).toBe('https://app.example.test');

    const foreign = await request(app.getHttpServer()).get('/health').set('Origin', 'https://evil.example');
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
  });
});
