import { readMail as readMailpitMessage, searchMails } from "@fundusstack/testing-sdk/environment";
import { setTimeout as delay } from "node:timers/promises";
import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { environment } from "./environment.ts";
import { installationError } from "./installationError.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";

/** How long a mail may take to arrive. */
const MAIL_TIMEOUT_MS = 30_000;

/** Mailpit of the bundle; only its API is used. */
const mailpit = { apiUrl: environment.mailpitUrl, smtpHost: "mailpit", smtpPort: 1025 };

/** Mails already read, so a step never takes an older code again. */
const read = new Set<string>();

/**
 * The text of the newest unread mail to `to` whose subject contains
 * `subject`, waiting until it arrives; it then counts as read.
 *
 * @param to - The address the mail is sent to.
 * @param subject - Part of the subject the mail must have.
 * @returns The mail's text, or why none arrived in time.
 */
export async function readMail(to: string, subject: string): Promise<IResult<string, IInstallationError>> {
  const deadline = Date.now() + MAIL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    // The Mailpit fixtures of `@fundusstack/testing-sdk` reject when Mailpit fails.
    const found = await attempt(() => searchMails(mailpit, to));
    if (!found.isOk) return err(installationError("Mailpit could not be searched.", found.error));
    const message = found.value.find(({ ID, Subject }) => !read.has(ID) && Subject.includes(subject));
    if (message !== undefined) {
      read.add(message.ID);
      const mail = await attempt(() => readMailpitMessage(mailpit, message.ID));
      return mail.isOk
        ? ok(mail.value.text)
        : err(installationError("Mailpit could not be read.", mail.error));
    }
    await delay(250);
  }
  return err(installationError(`No mail "${subject}" to ${to} arrived within ${MAIL_TIMEOUT_MS} ms.`));
}

/**
 * Marks every mail to `to` as read, so the next `readMail` waits for a new one.
 *
 * @param to - The address whose mails are skipped.
 * @returns Nothing, or why Mailpit could not be searched.
 */
export async function skipMails(to: string): Promise<IResult<void, IInstallationError>> {
  const found = await attempt(() => searchMails(mailpit, to));
  if (!found.isOk) return err(installationError("Mailpit could not be searched.", found.error));
  for (const { ID } of found.value) read.add(ID);
  return ok(undefined);
}
