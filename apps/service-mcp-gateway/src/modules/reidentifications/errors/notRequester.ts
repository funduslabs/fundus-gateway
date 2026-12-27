import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `403` `not_requester`: only the requester sees the identity.
 *
 * @returns The request error, without a source.
 */
export function notRequester(): IRequestError {
  return { code: "not_requester", detail: "Only the requester of a re-identification can reveal it." };
}
