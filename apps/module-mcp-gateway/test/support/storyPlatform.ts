import type { PlatformToast } from "@fundusstack/module-sdk";
import type { ITestPlatform } from "@fundusstack/module-sdk/testing";
import type { Page, Request } from "playwright/test";

/**
 * Every toast the console showed in the open route story, in order: the
 * test platform's (`window.storyPlatform`, `test/fixtures/routeStories.tsx`).
 * @param page The test's page, with a route story open.
 * @returns The toasts.
 */
export async function toastsOf(page: Page): Promise<PlatformToast[]> {
  return page.evaluate(() => [...(Reflect.get(window, "storyPlatform") as ITestPlatform).toasts]);
}

/**
 * Every request to the gateway's API the page sends from now on.
 * @param page The test's page.
 * @returns The requests, filled as the page sends them.
 */
export function gatewayRequests(page: Page): Request[] {
  const requests: Request[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/mcp-gateway/")) requests.push(request);
  });
  return requests;
}
