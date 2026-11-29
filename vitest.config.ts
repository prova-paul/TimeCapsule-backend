import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC keeps decorator metadata, which Nest's injection needs.
export default defineConfig({
  plugins: [swc.vite()],
  test: { include: ['test/**/*.spec.ts'], fileParallelism: false, globalSetup: ['test/global-setup.ts'],
    // Test-only values; real ones come from the environment.
    env: { JWT_SECRET: 'test-secret', APP_URL: 'http://localhost:8788', CORS_ORIGINS: 'http://localhost:8788', RATE_LIMIT: '1000', SMTP_URL: 'smtp://localhost:1025', MAIL_FROM: 'TimeCapsule <no-reply@localhost>', R2_ACCOUNT_ID: 'test', R2_ACCESS_KEY_ID: 'test', R2_SECRET_ACCESS_KEY: 'test', R2_BUCKET: 'test', JOBS_ENABLED: 'false', OPENAI_API_KEY: 'test', OPENAI_MODEL: 'test' },
  },
});
