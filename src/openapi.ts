import { writeFileSync } from 'node:fs';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createApp } from './app.js';

// Writes the committed openapi.json; CI fails if it differs from the code.
async function main() {
  process.env.DATABASE_URL ??= 'postgres://unused'; // the pool never connects here
  const app = await createApp();
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('TimeCapsule API').setVersion('0.1.0').build());
  writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(doc, null, 2) + '\n');
  await app.close();
}

void main();
