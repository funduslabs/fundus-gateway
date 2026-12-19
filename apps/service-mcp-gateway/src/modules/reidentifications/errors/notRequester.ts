import type { RequestError } from "@fundusstack/server";

/** `403` `not_requester`: only the requester sees the identity. */
export function notRequester(): RequestError {
  return { code: "not_requester", detail: "Only the requester of a re-identification can reveal it." };
}
