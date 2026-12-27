import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";

/** How a pre-registered OAuth client can authenticate at its provider, in the order the form offers them. */
export const OAUTH_CLIENT_METHODS = [
  "client_secret_basic",
  "client_secret_post",
  "none",
] as const satisfies readonly IOAuthClientValues["method"][];
