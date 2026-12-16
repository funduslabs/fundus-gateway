import { readMail as readMailpitMessage, searchMails } from "@fundusstack/testing";
import { setTimeout as delay } from "node:timers/promises";
import { environment } from "./environment.ts";

/** How long a mail may take to arrive. */
const MAIL_TIMEOUT_MS = 30_000;

/** Mailpit of the bundle; only its API is used. */
const mailpit = { apiUrl: environment.mailpitUrl, smtpHost: "mailpit", smtpPort: 1025 };

/** Mails already read, so a step never takes an older code again. */
const read = new Set<string>();

/**
 * The text of the newest unread mail to `to` whose subject contains
 * `subject`, waiting until it arrives; it then counts as read.
 */
export async function readMail(to: string, subject: string): Promise<string> {
  const deadline = Date.now() + MAIL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const message = (await searchMails(mailpit, to)).find(
      ({ ID, Subject }) => !read.has(ID) && Subject.includes(subject),
    );
    if (message !== undefined) {
      read.add(message.ID);
      return (await readMailpitMessage(mailpit, message.ID)).text;
    }
    await delay(250);
  }
  throw new Error(`No mail "${subject}" to ${to} arrived within ${MAIL_TIMEOUT_MS} ms.`);
}

/** Marks every mail to `to` as read, so the next `readMail` waits for a new one. */
export async function skipMails(to: string): Promise<void> {
  for (const { ID } of await searchMails(mailpit, to)) read.add(ID);
}
