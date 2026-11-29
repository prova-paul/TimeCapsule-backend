import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiNoContentResponse } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../common/auth.guard.js';
import * as Sentry from '@sentry/node';
import { IsString, MaxLength } from 'class-validator';

export class ClientErrorDto {
  @IsString() @MaxLength(200) type!: string;
  @IsString() @MaxLength(10_000) stack!: string;
}

/** The web app reports here so its CSP never needs the Sentry host. Public: errors happen before login. */
@Controller('client-errors')
@Public()
@UseGuards(ThrottlerGuard)
export class ClientErrorsController {
  @Post()
  @HttpCode(204)
  @ApiNoContentResponse()
  report(@Body() body: ClientErrorDto) {
    Sentry.captureEvent({
      level: 'error',
      tags: { source: 'web' },
      exception: { values: [{ type: body.type, value: '' }] },
      contexts: { web: { stack: body.stack } },
    });
  }
}
