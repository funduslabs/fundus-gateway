import type { RequestError } from "@fundusstack/server";

/** `403` `connection_needs_user`: only a person authorizes at a target system in a browser. */
export function connectionNeedsUser(): RequestError {
  return {
    code: "connection_needs_user",
    detail:
      "Only a user can connect an account to a target system; a service account cannot authorize in a browser.",
  };
}
