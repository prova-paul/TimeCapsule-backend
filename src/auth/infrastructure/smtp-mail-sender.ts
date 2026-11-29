import { createTransport, type Transporter } from 'nodemailer';
import { requireEnv } from '../../common/config.js';
import { MailSender } from '../domain/mail-sender.js';

/** SMTP: Mailpit locally (smtp://localhost:1025), Resend on staging and production. */
export class SmtpMailSender extends MailSender {
  private readonly transport: Transporter = createTransport(requireEnv('SMTP_URL'));
  private readonly from = requireEnv('MAIL_FROM');

  async send(to: string, subject: string, text: string) {
    await this.transport.sendMail({ from: this.from, to, subject, text });
  }
}
