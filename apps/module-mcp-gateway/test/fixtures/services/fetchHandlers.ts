import type { ICreateTestPlatformArgs } from "@fundusstack/module-sdk/testing";
import { http, type RequestHandler } from "msw";
import type { IRecordedRequest } from "../interfaces/IRecordedRequest.ts";

/** A body as JSON, or as text where it is no JSON. */
function bodyOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * MSW handlers that answer every request below `/api/` with `fetch`, a
 * handler of the test platform such as `fakeGateway()` or `gatewayFetch()`.
 * Each request is recorded in `window.apiRequests` first, for the module
 * tests: Playwright does not see the body of a request the service worker
 * answers.
 * @param fetch The handler that answers.
 * @returns The MSW handlers.
 */
export function fetchHandlers(fetch: NonNullable<ICreateTestPlatformArgs["fetch"]>): RequestHandler[] {
  return [
    http.all("*/api/*", async ({ request }) => {
      const text = await request.clone().text();
      const recorded: IRecordedRequest = {
        method: request.method,
        url: request.url,
        headers: Object.fromEntries(request.headers),
        body: text === "" ? null : bodyOf(text),
      };
      const requests = (Reflect.get(window, "apiRequests") as IRecordedRequest[] | undefined) ?? [];
      Reflect.set(window, "apiRequests", [...requests, recorded]);
      return fetch(request);
    }),
  ];
}
