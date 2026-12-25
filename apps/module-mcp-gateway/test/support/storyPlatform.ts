import type { PlatformToast } from "@fundusstack/module-sdk";
import type { ITestPlatform } from "@fundusstack/module-sdk/testing";
import type { Page } from "playwright/test";
import type { IRecordedRequest } from "../fixtures/interfaces/IRecordedRequest.ts";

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
 * Every request to the gateway's API the open story sent so far, in order,
 * as `fetchHandlers` recorded it, without the one with which the layout
 * around every page reads the person's guided tour.
 * @param page The test's page, with a story open.
 * @returns The requests.
 */
export async function gatewayRequests(page: Page): Promise<IRecordedRequest[]> {
  const requests = await page.evaluate(
    () => (Reflect.get(window, "apiRequests") as IRecordedRequest[] | undefined) ?? [],
  );
  return requests.filter(({ method, url }) => {
    const { pathname } = new URL(url);
    if (method === "GET" && pathname === "/api/mcp-gateway/v1/me/tour") return false;
    return pathname.startsWith("/api/mcp-gateway/");
  });
}

/**
 * Where the console in the open route story is: its path and its search
 * parameters, as `window.consoleLocation` reads them from its router.
 * @param page The test's page, with a route story open.
 * @returns The path and the search parameters.
 */
export async function consoleLocationOf(
  page: Page,
): Promise<{ pathname: string; search: Record<string, unknown> }> {
  return page.evaluate(() =>
    (
      Reflect.get(window, "consoleLocation") as () => Promise<{
        pathname: string;
        search: Record<string, unknown>;
      }>
    )(),
  );
}
