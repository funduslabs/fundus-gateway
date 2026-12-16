import { FundusError } from "@fundusstack/core";

/** `403` `connection_needs_user`: only a person authorizes at a target system in a browser. */
export function connectionNeedsUser(): FundusError {
  return new FundusError(
    "connection_needs_user",
    "Only a user can connect an account to a target system; a service account cannot authorize in a browser.",
    { status: 403 },
  );
}
