import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { MailSender } from '../src/auth/domain/mail-sender.js';
import { FileStorage } from '../src/common/storage/file-storage.js';
import { PushSender, type Push } from '../src/notifications/domain/push-sender.js';
import { AiTimeoutError, MessageGenerator, type GenerationInput } from '../src/ai/domain/message-generator.js';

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

/** Stands in for OpenAI; records exactly what it was sent. */
export class FakeGenerator extends MessageGenerator {
  calls: GenerationInput[] = [];
  fail: 'error' | 'timeout' | undefined;
  delayMs = 0;
  async generate(input: GenerationInput) {
    this.calls.push(input);
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    if (this.fail === 'timeout') throw new AiTimeoutError();
    if (this.fail === 'error') throw new Error('upstream 500');
    return `A ${input.tone} message`;
  }
}

/** Records pushes instead of calling Firebase; [dead] tokens are reported back as unregistered. */
export class FakePush extends PushSender {
  sent: (Push & { tokens: string[] })[] = [];
  dead: string[] = [];
  async send(tokens: string[], push: Push) {
    this.sent.push({ tokens, ...push });
    return tokens.filter((t) => this.dead.includes(t));
  }
}

export async function buildApp<S extends FileStorage = FakeStorage>(opts: { storage?: S } = {}) {
  const mail = new FakeMail();
  const storage = (opts.storage ?? new FakeStorage()) as S;
  const generator = new FakeGenerator();
  const push = new FakePush();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailSender)
    .useValue(mail)
    .overrideProvider(FileStorage)
    .useValue(storage)
    .overrideProvider(MessageGenerator)
    .useValue(generator)
    .overrideProvider(PushSender)
    .useValue(push)
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return { app, mail, storage, generator, push };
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
