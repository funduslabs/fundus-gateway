import { FundusError } from "@funduslabs/core";

/** `403` `connection_needs_user`: only a person authorizes at a target system in a browser (ADR 0025 §3). */
export function connectionNeedsUser(): FundusError {
  return new FundusError(
    "connection_needs_user",
    "Only a user can connect an account to a target system; a service account cannot authorize in a browser.",
    { status: 403 },
  );
}
