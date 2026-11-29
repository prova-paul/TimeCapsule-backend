import { Global, Module } from '@nestjs/common';
import { FileStorage } from './file-storage.js';
import { R2FileStorage } from './r2-file-storage.js';

@Global()
@Module({ providers: [{ provide: FileStorage, useFactory: () => new R2FileStorage() }], exports: [FileStorage] })
export class StorageModule {}
