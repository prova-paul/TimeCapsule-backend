import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { ApiError } from './api-error.js';

const PUBLIC = 'public';
/** Routes open without a session: sign-up, login, verify, reset, health (ADR-0009). */
export const Public = () => SetMetadata(PUBLIC, true);
/** Re-protects one route inside a @Public() controller. */
export const Private = () => SetMetadata(PUBLIC, false);

export interface AuthedRequest extends Request {
  userId: string;
}

/** Global guard: every route needs a valid access token unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    try {
      req.userId = (await this.jwt.verifyAsync<{ sub: string }>(token ?? '')).sub;
      return true;
    } catch {
      throw new ApiError(401, 'SESSION_EXPIRED', 'Please log in again.');
    }
  }
}
