import type { FetchFunction } from "@fundusstack/api-client";
import { FundusError } from "@fundusstack/core";
import type { BearerTokenTransport } from "../interfaces/BearerTokenTransport.ts";
import type { TransportFetchInput } from "../interfaces/TransportFetchInput.ts";
import { jsonApi } from "./jsonApi.ts";

/** A token as it may stand in an `Authorization` header: visible ASCII, no spaces. */
const TOKEN = /^[\x21-\x7e]+$/u;

/**
 * The `fetch` of a gateway client, on `reach` of `@fundusstack/api-client`
 * (no redirects; unreachable is `unavailable`). Every request must go to the client's
 * origin; anything else is refused before it is sent. With `moduleFetch`
 * the request goes through the module's `fetch`, which carries the
 * session; with `bearerToken` it carries `Authorization: Bearer` with the
 * transport's current token and never with the browser's cookies.
 */
export function createTransportFetch(input: TransportFetchInput): FetchFunction {
  const { origin, transport } = input;
  /** Refuses a request for another origin than the client's. */
  const requireOrigin = (request: Request): Request => {
    if (new URL(request.url).origin !== origin) {
      throw new FundusError(
        "forbidden",
        `The client reaches only ${origin}, not ${new URL(request.url).origin}.`,
      );
    }
    return request;
  };
  if ("fetch" in transport) {
    const sendThroughModule = jsonApi.reach(transport.fetch);
    return async (request) => sendThroughModule(requireOrigin(request));
  }
  const send = jsonApi.reach(input.fetch);
  return async (request) => {
    requireOrigin(request);
    const headers = new Headers(request.headers);
    headers.set("authorization", `Bearer ${await tokenOf(transport)}`);
    // Only the token authenticates: a session cookie of the same origin would win at the proxy.
    return send(new Request(request, { headers, credentials: "omit" }));
  };
}

/** The transport's current token; one that cannot stand in a header is refused. */
async function tokenOf(transport: BearerTokenTransport): Promise<string> {
  const token = await transport.token();
  if (typeof token !== "string" || !TOKEN.test(token)) {
    throw new FundusError("unauthenticated", "The transport's token is empty or not a bearer token.");
  }
  return token;
}
