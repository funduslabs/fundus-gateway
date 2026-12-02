import { FundusError } from "@funduslabs/core";
import type { BearerTokenTransport } from "../interfaces/BearerTokenTransport.ts";

/**
 * The transport of automation (ADR G-0012 §11.3): a personal access token
 * or a service account token of the platform, sent as `Authorization:
 * Bearer` to the tenant origin. Pass a function to read a token that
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
