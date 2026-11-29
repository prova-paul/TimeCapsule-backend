import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { ApiError } from '../../common/api-error.js';
import { requireEnv } from '../../common/config.js';
import { TimeZones } from '../../common/time-zones.js';
import { RecipientLinking } from '../../notifications/application/recipient-linking.js';
import { MailSender } from '../domain/mail-sender.js';
import { isStrongPassword } from '../domain/password-policy.js';
import { hashToken, newToken } from '../domain/tokens.js';
import { AuthRepository } from '../infrastructure/auth.repository.js';

const WEAK = () => new ApiError(400, 'WEAK_PASSWORD', 'Use at least 8 characters, with a letter and a number.');
const LINK_EXPIRED = () => new ApiError(400, 'LINK_EXPIRED', 'This link has expired. Request a new one.');
const INVALID = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
const EXPIRED_SESSION = () => new ApiError(401, 'SESSION_EXPIRED', 'Please log in again.');
// Compared against when the email is unknown, so timing does not reveal accounts.
const DUMMY_HASH = argon2.hash('timing-equaliser');

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly mail: MailSender,
    private readonly jwt: JwtService,
    private readonly zones: TimeZones,
    private readonly linking: RecipientLinking,
  ) {}

  async signUp(input: { fullName: string; email: string; password: string; timeZone: string }) {
    if (!isStrongPassword(input.password)) throw WEAK();
    if (!(await this.zones.isKnown(input.timeZone))) throw new ApiError(400, 'VALIDATION', 'Unknown time zone', { fields: ['timeZone'] });

    const email = normaliseEmail(input.email);
    const fullName = input.fullName.trim();
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const existing = await this.repo.findUserByEmail(email);
    if (existing?.emailVerifiedAt) return; // already an account: say nothing
    const userId = existing
      ? (await this.repo.updateSignUp(existing.id, passwordHash, fullName, input.timeZone), existing.id)
      : (await this.repo.createUser({ email, passwordHash, fullName, timeZone: input.timeZone })).id;

    const token = newToken();
    await this.repo.createLink(userId, 'verify', hashToken(token), '24 hours');
    await this.mail.send(email, 'Verify your TimeCapsule email', `Open this link within 24 hours to verify your email:\n${requireEnv('APP_URL')}/verify?token=${token}\n`);
  }

  async verify(token: string) {
    const userId = await this.repo.useLink('verify', hashToken(token));
    if (!userId) throw LINK_EXPIRED();
    await this.repo.markVerified(userId);
    await this.linking.linkVerifiedUser(userId);
  }

  /** Always silent about whether the account exists. */
  async forgotPassword(emailInput: string) {
    const user = await this.repo.findUserByEmail(normaliseEmail(emailInput));
    if (!user) return;
    const token = newToken();
    await this.repo.createLink(user.id, 'reset', hashToken(token), '1 hour');
    await this.mail.send(user.email, 'Reset your TimeCapsule password', `Open this link within 1 hour to choose a new password:\n${requireEnv('APP_URL')}/reset-password?token=${token}\n`);
  }

  async resetPassword(token: string, password: string) {
    const link = await this.repo.findLiveLink('reset', hashToken(token));
    if (!link) throw LINK_EXPIRED();
    if (!isStrongPassword(password)) throw WEAK();
    if (await argon2.verify(link.passwordHash, password)) throw new ApiError(400, 'SAME_PASSWORD', 'Choose a password different from your current one.');
    if (!(await this.repo.useLink('reset', hashToken(token)))) throw LINK_EXPIRED(); // used meanwhile
    await this.repo.setPassword(link.userId, await argon2.hash(password, { type: argon2.argon2id }));
    await this.repo.revokeAllRefreshTokens(link.userId); // ADR-0007: a reset ends every session
  }

  /** ADR-0007: a password change ends every session; this device gets a fresh one. */
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.repo.findUserById(userId);
    if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) throw INVALID();
    if (!isStrongPassword(newPassword)) throw WEAK();
    if (currentPassword === newPassword) throw new ApiError(400, 'SAME_PASSWORD', 'Choose a password different from your current one.');
    await this.repo.setPassword(userId, await argon2.hash(newPassword, { type: argon2.argon2id }));
    await this.repo.revokeAllRefreshTokens(userId);
    return this.issue(userId);
  }

  /** Returns a new access token and refresh token. */
  async login(emailInput: string, password: string) {
    const user = await this.repo.findUserByEmail(normaliseEmail(emailInput));
    const ok = await argon2.verify(user?.passwordHash ?? (await DUMMY_HASH), password);
    if (!user || !ok) throw INVALID();
    if (!user.emailVerifiedAt) throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first. Check your inbox for the link.');
    return this.issue(user.id);
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) throw EXPIRED_SESSION();
    const row = await this.repo.findRefreshToken(hashToken(refreshToken));
    if (!row) throw EXPIRED_SESSION();
    if (row.justRotated) throw EXPIRED_SESSION();
    if (row.revokedAt) {
      // A retired token came back: assume theft and end every session (ADR-0007).
      await this.repo.revokeAllRefreshTokens(row.userId);
      throw EXPIRED_SESSION();
    }
    if (!(await this.repo.revokeRefreshToken(row.id))) throw EXPIRED_SESSION(); // a concurrent rotation won
    if (!row.live) throw EXPIRED_SESSION();
    return this.issue(row.userId);
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const row = await this.repo.findRefreshToken(hashToken(refreshToken));
    if (row) await this.repo.revokeRefreshToken(row.id);
  }

  private async issue(userId: string) {
    const refreshToken = newToken();
    await this.repo.addRefreshToken(userId, hashToken(refreshToken));
    return { accessToken: await this.jwt.signAsync({ sub: userId }), refreshToken };
  }
}
