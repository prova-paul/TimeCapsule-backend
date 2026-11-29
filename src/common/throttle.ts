import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ApiError } from './api-error.js';

/** Auth routes answer 429 AUTH_RATE_LIMITED, never the AI limit code (ADR-0010). */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(): Promise<void> {
    throw new ApiError(429, 'AUTH_RATE_LIMITED', 'Too many attempts. Wait a few minutes and try again.');
  }
}
