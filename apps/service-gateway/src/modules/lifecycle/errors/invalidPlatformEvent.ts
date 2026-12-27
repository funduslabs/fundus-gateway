import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `400` `bad_request`: a signed body that is not a platform event of its `webhook-id`.
 *
 * @param detail - What is wrong with the delivery, in words.
 * @returns The request error.
 */
export function invalidPlatformEvent(detail: string): IRequestError {
  return { code: "bad_request", detail: `The delivery is not a platform event: ${detail}.` };
}
