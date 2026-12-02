import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { type AuthedRequest, Private, Public } from '../../common/auth.guard.js';
import { AuthThrottlerGuard } from '../../common/throttle.js';
import { AuthService } from '../application/auth.service.js';
import { apiPrefix } from '../../common/config.js';

export class SignUpDto {
  @IsString() @MinLength(1) @MaxLength(80) fullName!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MaxLength(128) password!: string;
  @IsString() @MaxLength(64) timeZone!: string;
}

export class LoginDto {
  @IsString() @MaxLength(254) email!: string;
  @IsString() @MaxLength(128) password!: string;
}

export class TokenDto {
  @IsString() @MaxLength(100) token!: string;
}

export class EmailDto {
  @IsString() @MaxLength(254) email!: string;
}

export class ResetDto {
  @IsString() @MaxLength(100) token!: string;
  @IsString() @MaxLength(128) password!: string;
}

export class ChangePasswordDto {
  @IsString() @MaxLength(128) currentPassword!: string;
  @IsString() @MaxLength(128) newPassword!: string;
}

export class AccessTokenResponse {
  @ApiProperty() accessToken!: string;
  /** Only for native clients (`X-Client: native`); web gets the cookie (ADR-0015). */
  @ApiPropertyOptional() refreshToken?: string;
}

/** Native clients send the refresh token here; web sends the cookie and no body (ADR-0015). */
export class RefreshTokenDto {
  @IsOptional() @IsString() @MaxLength(100) refreshToken?: string;
}

const COOKIE = 'tc_refresh';
// Scoped to the refresh/logout routes; under /api when the service also serves the web app (ADR-0016).
const cookieOptions = (): CookieOptions => ({ httpOnly: true, secure: true, sameSite: 'strict', path: `${apiPrefix()}/auth` });
const isNative = (req: Request) => req.get('x-client') === 'native';
const tokenFrom = (req: Request, body: RefreshTokenDto) => (isNative(req) ? body.refreshToken : req.cookies?.[COOKIE]);

/** Web: refresh token in the HttpOnly cookie. Native: in the body, for secure storage (ADR-0015). */
function session(req: Request, res: Response, tokens: { accessToken: string; refreshToken: string }): AccessTokenResponse {
  if (isNative(req)) return tokens;
  res.cookie(COOKIE, tokens.refreshToken, { ...cookieOptions(), maxAge: 30 * 24 * 3600 * 1000 });
  return { accessToken: tokens.accessToken };
}

@Controller('auth')
@ApiHeader({ name: 'X-Client', required: false, description: '`native` for Android/iOS (ADR-0015)' })
@Public()
@UseGuards(AuthThrottlerGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('sign-up')
  @HttpCode(204)
  @ApiNoContentResponse()
  async signUp(@Body() body: SignUpDto) {
    await this.auth.signUp(body);
  }

  @Post('verify')
  @HttpCode(204)
  @ApiNoContentResponse()
  async verify(@Body() body: TokenDto) {
    await this.auth.verify(body.token);
  }

  @Post('forgot')
  @HttpCode(204)
  @ApiNoContentResponse()
  async forgot(@Body() body: EmailDto) {
    await this.auth.forgotPassword(body.email);
  }

  @Post('reset')
  @HttpCode(204)
  @ApiNoContentResponse()
  async reset(@Body() body: ResetDto) {
    await this.auth.resetPassword(body.token, body.password);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: AccessTokenResponse })
  async login(@Req() req: Request, @Body() body: LoginDto, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    return session(req, res, await this.auth.login(body.email, body.password));
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOkResponse({ type: AccessTokenResponse })
  async refresh(@Req() req: Request, @Body() body: RefreshTokenDto, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    return session(req, res, await this.auth.refresh(tokenFrom(req, body)));
  }

  @Post('password')
  @Private()
  @HttpCode(200)
  @ApiOkResponse({ type: AccessTokenResponse })
  async changePassword(@Req() req: AuthedRequest, @Body() body: ChangePasswordDto, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    return session(req, res, await this.auth.changePassword(req.userId, body.currentPassword, body.newPassword));
  }

  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  async logout(@Req() req: Request, @Body() body: RefreshTokenDto, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(tokenFrom(req, body));
    if (!isNative(req)) res.clearCookie(COOKIE, cookieOptions());
  }
}
