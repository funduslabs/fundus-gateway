import { FundusError } from "@fundusstack/core";
import type { BearerTokenTransport } from "../interfaces/BearerTokenTransport.ts";

/**
 * The transport of automation: an access token the platform issued to a
 * service account or an OAuth client for the gateway, sent as
 * `Authorization: Bearer` to the tenant origin. Pass a function to read a token that
 * changes (one from a secret store, say); it is called before every
 * request.
 */
export function bearerToken(token: string | (() => string | Promise<string>)): BearerTokenTransport {
  if (typeof token === "string") {
    if (token === "") throw new FundusError("bad_request", "The bearer token is empty.");
    return { token: async () => token };
  }
  return { token: async () => token() };
}
