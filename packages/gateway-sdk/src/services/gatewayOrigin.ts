import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IGatewayTransport } from "../interfaces/IGatewayTransport.ts";
import { gatewayError } from "../errors/gatewayError.ts";

/** Hosts a token may be sent to over plain HTTP: the local machine only. */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Whether a parsed tenant URL is an HTTP(S) origin without a path, query, fragment or user info. */
function isBareOrigin(url: URL | undefined): url is URL {
  return (
    url !== undefined &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.username === "" &&
    url.password === "" &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === ""
  );
}

/** The origin of a module's client: only that of the module's own page. */
function moduleOriginOf(url: URL): IResult<string, IApiError> {
  const page = globalThis.location?.origin;
  if (page !== undefined && url.origin !== page) {
    return err(
      gatewayError("forbidden", `A module on ${page} reaches only its own origin, not ${url.origin}.`),
    );
  }
  return ok(url.origin);
}

/** The origin of a client with a token: HTTPS, or HTTP to the local machine. */
function tokenOriginOf(url: URL): IResult<string, IApiError> {
  if (url.protocol === "http:" && !LOOPBACK_HOSTS.has(url.hostname)) {
    return err(gatewayError("bad_request", `A token is sent over HTTPS only, not to ${url.origin}.`));
  }
  return ok(url.origin);
}

/**
 * The origin every request of a client goes to: the tenant origin of
 * `tenantUrl`, which must be an origin without a path, query or user info.
 * A module reaches only the origin of its own page, so the session's
 * `fetch` is never handed a request for another site; a token is sent over
 * HTTPS only, or over HTTP to the local machine.
 *
 * @param tenantUrl - The tenant URL of the client's input.
 * @param transport - The transport of the client.
 * @returns The origin, or `bad_request` (`400`) or `forbidden` (`403`).
 */
export function gatewayOrigin(tenantUrl: string, transport: IGatewayTransport): IResult<string, IApiError> {
  const url = URL.canParse(tenantUrl) ? new URL(tenantUrl) : undefined;
  if (!isBareOrigin(url)) {
    // The input is not repeated: it may hold user info or a token in its query.
    return err(
      gatewayError(
        "bad_request",
        "The tenant URL is not an origin without path, query or user info, such as https://acme.example.com.",
      ),
    );
  }
  return "fetch" in transport ? moduleOriginOf(url) : tokenOriginOf(url);
}
