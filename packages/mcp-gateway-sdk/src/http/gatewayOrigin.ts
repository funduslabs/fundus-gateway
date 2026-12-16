import { FundusError } from "@fundusstack/core";
import type { GatewayTransport } from "../interfaces/GatewayTransport.ts";

/** Hosts a token may be sent to over plain HTTP: the local machine only. */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The origin every request of a client goes to: the tenant origin of
 * `tenantUrl`, which must be an origin without a path, query or user info.
 * A module reaches only the origin of its own page, so the session's
 * `fetch` is never handed a request for another site; a token is sent over
 * HTTPS only, or over HTTP to the local machine.
 */
export function gatewayOrigin(tenantUrl: string, transport: GatewayTransport): string {
  const url = URL.canParse(tenantUrl) ? new URL(tenantUrl) : undefined;
  if (
    url === undefined ||
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username !== "" ||
    url.password !== "" ||
    url.pathname !== "/" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    // The input is not repeated: it may hold user info or a token in its query.
    throw new FundusError(
      "bad_request",
      "The tenant URL is not an origin without path, query or user info, such as https://acme.example.com.",
    );
  }
  if ("fetch" in transport) {
    const page = globalThis.location?.origin;
    if (page !== undefined && url.origin !== page) {
      throw new FundusError(
        "forbidden",
        `A module on ${page} reaches only its own origin, not ${url.origin}.`,
      );
    }
    return url.origin;
  }
  if (url.protocol === "http:" && !LOOPBACK_HOSTS.has(url.hostname)) {
    throw new FundusError("bad_request", `A token is sent over HTTPS only, not to ${url.origin}.`);
  }
  return url.origin;
}
