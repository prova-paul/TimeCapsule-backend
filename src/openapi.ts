import { writeFileSync } from 'node:fs';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createApp } from './app.js';

// Writes the committed openapi.json; CI fails if it differs from the code.
async function main() {
  // Placeholders: generating the document connects to nothing and sends nothing.
  process.env.DATABASE_URL ??= 'postgres://unused';
  process.env.JWT_SECRET ??= 'unused';
  process.env.SMTP_URL ??= 'smtp://unused';
  process.env.MAIL_FROM ??= 'unused@example.com';
  const app = await createApp();
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('TimeCapsule API').setVersion('0.1.0').build());
  writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(doc, null, 2) + '\n');
  await app.close();
}

void main();
