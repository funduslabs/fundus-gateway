import { FundusError } from "@funduslabs/core";

/** `403` `not_requester`: only the requester sees the identity (ADR 0003 §3.3). */
export function notRequester(): FundusError {
  return new FundusError("not_requester", "Only the requester of a re-identification can reveal it.", {
    status: 403,
  });
}
