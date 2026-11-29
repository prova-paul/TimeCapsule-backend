import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { MailSender } from '../src/auth/domain/mail-sender.js';
import { FileStorage } from '../src/common/storage/file-storage.js';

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

/** In-memory R2 stand-in. */
export class FakeStorage extends FileStorage {
  objects = new Map<string, { body: Buffer; contentType: string; lastModified: Date }>();
  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType, lastModified: new Date() });
  }
  async list(prefix: string) {
    return [...this.objects].filter(([k]) => k.startsWith(prefix)).map(([key, o]) => ({ key, lastModified: o.lastModified }));
  }
  /** Makes every object look [hours] old. */
  age(hours: number) {
    for (const o of this.objects.values()) o.lastModified = new Date(Date.now() - hours * 3600_000);
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
  async signedGetUrl(key: string) {
    return `https://r2.test/${key}?expires=3600`;
  }
}

export async function buildApp() {
  const mail = new FakeMail();
  const storage = new FakeStorage();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailSender)
    .useValue(mail)
    .overrideProvider(FileStorage)
    .useValue(storage)
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return { app, mail, storage };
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
    upload: (url: string, field: string, file: Buffer, name: string) => http().put(url).set('Authorization', auth).attach(field, file, name),
    uploadPost: (url: string, field: string, file: Buffer, name: string) => http().post(url).set('Authorization', auth).attach(field, file, name),
  };
}
