import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Response } from 'express';
import { ApiError } from './api-error.js';

/** ADR-0010: every error leaves as `{ error: { code, message, details? } }`. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ApiError) {
      const { code, message, details } = exception;
      res.status(exception.getStatus()).json({ error: { code, message, ...(details !== undefined && { details }) } });
      return;
    }

    if (exception instanceof HttpException && exception.getStatus() < 500) {
      const status = exception.getStatus();
      res.status(status).json({ error: { code: status === 404 ? 'NOT_FOUND' : 'VALIDATION', message: exception.message } });
      return;
    }

    // Log the stack without its message line: messages may hold user content (BR-04).
    const err = exception instanceof Error ? exception : new Error(String(exception));
    this.logger.error(`${err.name}\n${err.stack?.split('\n').slice(1).join('\n') ?? ''}`);
    Sentry.captureException(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
}
