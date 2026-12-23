import "server-only";
import { assertLocal } from "@/server/errors";
export type EmailMessage = { to: string; subject: string; body: string };
export interface EmailAdapter {
  send(message: EmailMessage): Promise<void>;
}
// Memory-only outbox: no SMTP, third-party API, filesystem PII or console logging.
export class LocalEmailAdapter implements EmailAdapter {
  readonly outbox: EmailMessage[] = [];
  async send(message: EmailMessage) {
    assertLocal();
    this.outbox.push(message);
  }
}
