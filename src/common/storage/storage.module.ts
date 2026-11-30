import { Global, Module } from '@nestjs/common';
import { requireEnv } from '../config.js';
import { FileStorage } from './file-storage.js';
import { LocalFileStorage } from './local-file-storage.js';
import { LocalFilesController } from './local-files.controller.js';
import { R2FileStorage } from './r2-file-storage.js';

// ADR-0013: R2 only when its bucket is configured; otherwise files stay on this machine.
const storage = () =>
  process.env.R2_BUCKET
    ? new R2FileStorage()
    : new LocalFileStorage(
        process.env.LOCAL_FILES_DIR ?? '.local-files',
        process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 3000}`,
        requireEnv('JWT_SECRET'),
      );

@Global()
@Module({ controllers: [LocalFilesController], providers: [{ provide: FileStorage, useFactory: storage }], exports: [FileStorage] })
export class StorageModule {}
