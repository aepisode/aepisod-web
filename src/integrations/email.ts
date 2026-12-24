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
    if (process.env.AEPISOD_MAIL === "fail") throw Error();
    this.outbox.push(message);
  }
}
const local = globalThis as typeof globalThis & { mail?: LocalEmailAdapter };
const outbox = (local.mail ??= new LocalEmailAdapter());
export const emailReady = false;
export const mailer: EmailAdapter = outbox;
export function localMessages() {
  assertLocal();
  return outbox.outbox.slice().reverse();
}
