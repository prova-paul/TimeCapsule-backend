import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiError } from '../api-error.js';
import { Public } from '../auth.guard.js';
import { FileStorage } from './file-storage.js';
import { LocalFileStorage } from './local-file-storage.js';

/** Serves LocalFileStorage's signed URLs; the signature is the access check, like an R2 pre-signed URL. */
@ApiExcludeController()
@Public()
@Controller('local-files')
export class LocalFilesController {
  constructor(private readonly storage: FileStorage) {}

  @Get(':key')
  async get(@Param('key') key: string, @Query('exp') exp: string | undefined, @Query('sig') sig: string | undefined, @Res() res: Response) {
    const file = this.storage instanceof LocalFileStorage ? await this.storage.read(key, exp, sig).catch(() => undefined) : undefined;
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found');
    res.type(file.contentType).set('Cache-Control', 'private, max-age=3600').send(file.body);
  }
}
