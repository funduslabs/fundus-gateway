import { setTimeout as delay } from "node:timers/promises";
import { environment } from "./environment.ts";
import { expectStatus } from "./expectStatus.ts";
import { sendRequest } from "./sendRequest.ts";

/** How long a mail may take to arrive. */
const MAIL_TIMEOUT_MS = 30_000;

/** Mails already read, so a step never takes an older code again. */
const read = new Set<string>();

/**
 * The text of the newest unread mail to `to` whose subject contains
 * `subject`, waiting until it arrives; it then counts as read.
 */
export async function readMail(to: string, subject: string): Promise<string> {
  const deadline = Date.now() + MAIL_TIMEOUT_MS;
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  while (Date.now() < deadline) {
    const search = expectStatus<{ messages: { ID: string }[] }>(
      await sendRequest({ url: `${environment.mailpitUrl}/api/v1/search?query=${query}` }),
      200,
      "Mailpit's search",
    );
    const message = search.messages.find(({ ID }) => !read.has(ID));
    if (message !== undefined) {
      read.add(message.ID);
      const { Text } = expectStatus<{ Text: string }>(
        await sendRequest({ url: `${environment.mailpitUrl}/api/v1/message/${message.ID}` }),
        200,
        "Mailpit's message",
      );
      return Text;
    }
    await delay(250);
  }
  throw new Error(`No mail "${subject}" to ${to} arrived within ${MAIL_TIMEOUT_MS} ms.`);
}

/** Marks every mail there is as read, so the next `readMail` waits for a new one. */
export async function skipMails(): Promise<void> {
  const list = expectStatus<{ messages: { ID: string }[] }>(
    await sendRequest({ url: `${environment.mailpitUrl}/api/v1/messages?limit=1000` }),
    200,
    "Mailpit's messages",
  );
  for (const { ID } of list.messages) read.add(ID);
}
