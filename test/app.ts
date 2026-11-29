import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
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

/** Signs up, verifies and logs in; returns a request helper that carries the access token. */
export async function signedIn(app: INestApplication, mail: FakeMail, email: string, fullName = 'Rina Das') {
  const http = () => request(app.getHttpServer());
  await http().post('/auth/sign-up').send({ fullName, email, password: 'secret123', timeZone: 'Asia/Dhaka' });
  await http().post('/auth/verify').send({ token: new URL(mail.lastLink(email)!).searchParams.get('token') });
  const login = await http().post('/auth/login').send({ email, password: 'secret123' });
  const auth = `Bearer ${login.body.accessToken}`;
  return {
    get: (url: string) => http().get(url).set('Authorization', auth),
    post: (url: string, body?: object) => http().post(url).set('Authorization', auth).send(body),
    patch: (url: string, body: object) => http().patch(url).set('Authorization', auth).send(body),
    delete: (url: string) => http().delete(url).set('Authorization', auth),
  };
}
