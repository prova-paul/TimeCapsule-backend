import { writeFileSync } from 'node:fs';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createApp } from './app.js';

// Writes the committed openapi.json; CI fails if it differs from the code.
async function main() {
  // Placeholders: generating the document connects to nothing and sends nothing.
  process.env.DATABASE_URL ??= 'postgres://unused';
  process.env.JWT_SECRET ??= 'unused';
  process.env.JOBS_ENABLED = 'false';
  process.env.OPENAI_API_KEY ??= 'unused';
  process.env.OPENAI_MODEL ??= 'unused';
  process.env.SMTP_URL ??= 'smtp://unused';
  process.env.MAIL_FROM ??= 'unused@example.com';
  for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) process.env[k] ??= 'unused';
  const app = await createApp();
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('TimeCapsule API').setVersion('0.1.0').build());
  writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(doc, null, 2) + '\n');
  await app.close();
}

void main();
