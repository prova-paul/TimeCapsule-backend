import * as Sentry from '@sentry/node';
import type { ErrorEvent } from '@sentry/node';

/** BR-04: strip request bodies, form values and any user text before an event leaves. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.message;
  delete event.extra;
  delete event.breadcrumbs;
  if (event.request) event.request = { method: event.request.method, url: event.request.url?.split('?')[0] };
  if (event.user) event.user = event.user.id ? { id: event.user.id } : undefined;
  for (const value of event.exception?.values ?? []) value.value = '';
  return event;
}

export function initReporting() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT,
    beforeSend: scrubEvent,
    beforeBreadcrumb: () => null,
  });
}
