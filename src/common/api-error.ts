import { HttpException } from '@nestjs/common';

/** Throw this for every expected failure; codes are ADR-0010's. */
export class ApiError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message, status);
  }
}
