import type { ICreateTestPlatformArgs } from "@fundusstack/module-sdk/testing";
import { http, type RequestHandler } from "msw";
import { fakeGateway } from "../services/fakeGateway.ts";
import { gatewayFetch } from "../services/gatewayFetch.ts";

/**
 * MSW handlers that answer every request below `/api/` with `fetch`, a
 * handler of the test platform such as `fakeGateway()` or `gatewayFetch()`.
 */
export function fetchHandlers(fetch: NonNullable<ICreateTestPlatformArgs["fetch"]>): RequestHandler[] {
  return [http.all("*/api/*", ({ request }) => fetch(request))];
}

/**
 * MSW handlers of a fake gateway with `fixtures` (see `fakeGateway`): the
 * gateway's API and the platform's directory, with the service's rules;
 * anything else below `/api/` is `404`. Each call has its own state.
 */
export function gatewayHandlers(...args: Parameters<typeof fakeGateway>): RequestHandler[] {
  return fetchHandlers(fakeGateway(...args));
}

/** MSW handlers of a gateway the platform cannot reach: every request below `/api/` gets `status`. */
export function unavailableGatewayHandlers(status = 503): RequestHandler[] {
  return fetchHandlers(gatewayFetch(status));
}
