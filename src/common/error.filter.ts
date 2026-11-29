import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Response } from 'express';
import { ApiError } from './api-error.js';

// Check constraints are named ck_<table>__<column>__<rule>; the API field is the column in camelCase.
const FIELD_ALIASES: Record<string, string> = { 'messages.body': 'message' };

/** Codes the database raises itself (immutability triggers). */
function databaseCode(exception: unknown): string | undefined {
  for (let e = exception as { code?: string; message?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === 'P0001' && e.message === 'NOT_DRAFT') return e.message;
  }
}

function checkViolationField(exception: unknown): string | undefined {
  for (let e = exception as { code?: string; constraint?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    const m = e.code === '23514' ? e.constraint?.match(/^ck_([a-z_]+)__([a-z_]+)__/) : null;
    if (m) return FIELD_ALIASES[`${m[1]}.${m[2]}`] ?? m[2].replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  }
}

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

    if (databaseCode(exception) === 'NOT_DRAFT') {
      res.status(409).json({ error: { code: 'NOT_DRAFT', message: "This capsule is already sealed and can't be changed." } });
      return;
    }

    const field = checkViolationField(exception);
    if (field) {
      res.status(400).json({ error: { code: 'VALIDATION', message: 'Check the highlighted fields', details: { fields: [field] } } });
      return;
    }

    if (exception instanceof HttpException && exception.getStatus() < 500) {
      const status = exception.getStatus();
      res.status(status).json({ error: { code: status === 404 ? 'NOT_FOUND' : status === 413 ? 'FILE_TOO_LARGE' : 'VALIDATION', message: exception.message } });
      return;
    }

    // Log the stack without its message line: messages may hold user content (BR-04).
    const err = exception instanceof Error ? exception : new Error(String(exception));
    this.logger.error(`${err.name}\n${err.stack?.split('\n').slice(1).join('\n') ?? ''}`);
    Sentry.captureException(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
}
