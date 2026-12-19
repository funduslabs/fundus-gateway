import type { ICreateTestPlatformArgs } from "@fundusstack/module-sdk/testing";
import { http, type RequestHandler } from "msw";

/**
 * MSW handlers that answer every request below `/api/` with `fetch`, a
 * handler of the test platform such as `fakeGateway()` or `gatewayFetch()`.
 * @param fetch The handler that answers.
 * @returns The MSW handlers.
 */
export function fetchHandlers(fetch: NonNullable<ICreateTestPlatformArgs["fetch"]>): RequestHandler[] {
  return [http.all("*/api/*", ({ request }) => fetch(request))];
}
