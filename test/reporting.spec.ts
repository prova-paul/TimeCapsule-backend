import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/node';

// Sentry is faked at its boundary.
vi.mock('@sentry/node', async (orig) => ({ ...(await orig<typeof import('@sentry/node')>()), captureEvent: vi.fn() }));
import type { ErrorEvent } from '@sentry/node';
import { createApp } from '../src/app.js';
import { scrubEvent } from '../src/common/reporting.js';

const SECRET = 'Dear Mum, open this in 2040';

describe('Error reporting', () => {
  it('Scrubbing test: user text never leaves in the event', () => {
    const event = {
      message: SECRET,
      exception: { values: [{ type: 'Error', value: SECRET }] },
      request: { data: { message: SECRET }, query_string: `q=${SECRET}`, cookies: { refresh: 'x' }, headers: { cookie: 'x' } },
      extra: { body: SECRET },
      breadcrumbs: [{ message: SECRET, data: { form: SECRET } }],
      user: { id: 'u1', email: 'a@b.c', ip_address: '1.2.3.4' },
    } as unknown as ErrorEvent;

    const out = scrubEvent(event);

    expect(JSON.stringify(out)).not.toContain(SECRET);
    expect(JSON.stringify(out)).not.toContain('a@b.c');
    expect(out.exception?.values?.[0].type).toBe('Error');
    expect(out.user).toEqual({ id: 'u1' });
  });

  describe('client errors route', () => {
    let app: INestApplication;

    beforeAll(async () => {
      app = await createApp();
      await app.init();
    });
    afterAll(() => app.close());

    it('forwards a web error type and stack to Sentry', async () => {
      const res = await request(app.getHttpServer()).post('/client-errors').send({ type: 'StateError', stack: 'main.dart.js 1:2' });
      expect(res.status).toBe(204);
      expect(Sentry.captureEvent).toHaveBeenCalledWith(expect.objectContaining({ tags: { source: 'web' } }));
    });

    it('refuses an oversized or malformed report', async () => {
      const big = await request(app.getHttpServer()).post('/client-errors').send({ type: 'x', stack: 'y'.repeat(10_001) });
      expect(big.status).toBe(400);
      const bad = await request(app.getHttpServer()).post('/client-errors').send({ type: 42 });
      expect(bad.status).toBe(400);
    });
  });
});
