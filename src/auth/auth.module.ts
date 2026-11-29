import { Module } from '@nestjs/common';
import { AuthService } from './application/auth.service.js';
import { MailSender } from './domain/mail-sender.js';
import { AuthRepository } from './infrastructure/auth.repository.js';
import { SmtpMailSender } from './infrastructure/smtp-mail-sender.js';
import { AuthController } from './presentation/auth.controller.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, { provide: MailSender, useFactory: () => new SmtpMailSender() }],
})
export class AuthModule {}
