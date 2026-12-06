import { Logger } from '@nestjs/common';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { PushSender, type Push } from '../domain/push-sender.js';

const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);

/**
 * Firebase Cloud Messaging. Reads the service account from GOOGLE_APPLICATION_CREDENTIALS (a Render secret file);
 * without it, pushes are skipped and the in-app bell is the only notice.
 */
export class FirebasePushSender extends PushSender {
  private readonly logger = new Logger(FirebasePushSender.name);
  private readonly messaging: Messaging | undefined = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()
    ? getMessaging(initializeApp({ credential: applicationDefault() }))
    : undefined;

  async send(tokens: string[], push: Push) {
    if (!this.messaging || tokens.length === 0) return [];
    const res = await this.messaging.sendEachForMulticast({
      tokens,
      notification: { title: push.title, body: push.body },
      data: push.data,
      android: { priority: 'high', notification: { channelId: 'capsule-news', icon: 'ic_stat_hourglass', color: '#CC3A6C' } },
    });
    const dead = tokens.filter((_, i) => DEAD.has(res.responses[i].error?.code ?? ''));
    if (res.failureCount > dead.length) this.logger.warn(`${res.failureCount - dead.length} push(es) failed`);
    return dead;
  }
}
