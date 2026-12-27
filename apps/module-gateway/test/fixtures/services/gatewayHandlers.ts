import type { RequestHandler } from "msw";
import { fakeGateway } from "./fakeGateway.ts";
import { fetchHandlers } from "./fetchHandlers.ts";

/**
 * MSW handlers of a fake gateway with `fixtures` (see `fakeGateway`): the
 * gateway's API and the platform's directory, with the service's rules;
 * anything else below `/api/` is `404`. Each call has its own state.
 * @param args The fixtures and options of `fakeGateway`.
 * @returns The MSW handlers.
 */
export function gatewayHandlers(...args: Parameters<typeof fakeGateway>): RequestHandler[] {
  return fetchHandlers(fakeGateway(...args));
}
