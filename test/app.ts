import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { MailSender } from '../src/auth/domain/mail-sender.js';

/** Captures account emails instead of sending them (fake at the boundary). */
export class FakeMail extends MailSender {
  sent: { to: string; subject: string; text: string }[] = [];
  async send(to: string, subject: string, text: string) {
    this.sent.push({ to, subject, text });
  }
  lastLink(to: string) {
    const mail = this.sent.filter((m) => m.to === to).at(-1);
    return mail?.text.match(/https?:\/\/\S+/)?.[0];
  }
}

export async function buildApp() {
  const mail = new FakeMail();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailSender).useValue(mail).compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return { app, mail };
}
