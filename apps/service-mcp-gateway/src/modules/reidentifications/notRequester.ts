import { FundusError } from "@fundusstack/core";

/** `403` `not_requester`: only the requester sees the identity. */
export function notRequester(): FundusError {
  return new FundusError("not_requester", "Only the requester of a re-identification can reveal it.", {
    status: 403,
  });
}
