import type { RequestHandler } from "msw";
import { fetchHandlers } from "./fetchHandlers.ts";
import { gatewayFetch } from "./gatewayFetch.ts";

/**
 * MSW handlers of a gateway the platform cannot reach: every request below `/api/` gets `status`.
 * @param status The status of every answer, `503` by default.
 * @returns The MSW handlers.
 */
export function unavailableGatewayHandlers(status = 503): RequestHandler[] {
  return fetchHandlers(gatewayFetch(status));
}
