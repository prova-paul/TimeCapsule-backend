import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProperty } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { type AuthedRequest, Private, Public } from '../../common/auth.guard.js';
import { AuthThrottlerGuard } from '../../common/throttle.js';
import { AuthService } from '../application/auth.service.js';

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
}

const COOKIE = 'tc_refresh';
const cookieOptions: CookieOptions = { httpOnly: true, secure: true, sameSite: 'strict', path: '/auth' };

@Controller('auth')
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
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    const { accessToken, refreshToken } = await this.auth.login(body.email, body.password);
    res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 3600 * 1000 });
    return { accessToken };
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOkResponse({ type: AccessTokenResponse })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    const { accessToken, refreshToken } = await this.auth.refresh(req.cookies?.[COOKIE]);
    res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 3600 * 1000 });
    return { accessToken };
  }

  @Post('password')
  @Private()
  @HttpCode(200)
  @ApiOkResponse({ type: AccessTokenResponse })
  async changePassword(@Req() req: AuthedRequest, @Body() body: ChangePasswordDto, @Res({ passthrough: true }) res: Response): Promise<AccessTokenResponse> {
    const { accessToken, refreshToken } = await this.auth.changePassword(req.userId, body.currentPassword, body.newPassword);
    res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 3600 * 1000 });
    return { accessToken };
  }

  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[COOKIE]);
    res.clearCookie(COOKIE, cookieOptions);
  }
}
