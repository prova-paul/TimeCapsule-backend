/** Port for account emails (verify, reset). Recipients of Capsules are never emailed (ADR-0001). */
export abstract class MailSender {
  abstract send(to: string, subject: string, text: string): Promise<void>;
}
