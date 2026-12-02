import { createModuleRoute, isModuleRoutes } from "@funduslabs/module-sdk";
import { createTestPlatform, type CreateTestPlatformOptions } from "@funduslabs/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import de from "./locales/de.json";
import en from "./locales/en.json";
import { eventRefetchDelayMs } from "./console/useGatewayEvents.ts";
import routes from "./routes.tsx";
import { gatewayFetch } from "./testing/gatewayFetch.ts";

afterEach(cleanup);

/**
 * Mounts `./routes` below `/mcp-gateway` as `module-platform` does, with
 * `createModuleRoute` of the shared SDK, and opens `path`.
 */
function openConsole(
  path: string,
  options: Omit<CreateTestPlatformOptions, "product" | "translations"> = {},
) {
  const test = createTestPlatform({
    fetch: gatewayFetch(),
    ...options,
    product: { slug: "mcp-gateway" },
    translations: { en, de },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet });
  const productRoute = createModuleRoute({ parentRoute: rootRoute, routes, platform: test.platform });
  const router = createRouter({
    routeTree: rootRoute.addChildren([productRoute]),
    history: createMemoryHistory({ initialEntries: [`/mcp-gateway${path}`] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { test, queryClient };
}

describe("./routes", () => {
  it("is a defineRoutes result with English and German texts", () => {
    expect(isModuleRoutes(routes)).toBe(true);
    expect(Object.keys(routes.translations)).toEqual(["en", "de"]);
  });

  it.each([
    ["", "Overview", []],
    ["/catalog", "Catalog", []],
    ["/connections", "My connections", []],
    ["/servers", "Servers", ["mcp_gateway.manage_servers"]],
    ["/access", "Access", ["mcp_gateway.manage_servers"]],
    ["/audit", "Audit", ["mcp_gateway.read_audit"]],
  ])("opens /mcp-gateway%s with the page %s", async (path, title, permissions) => {
    openConsole(path, { permissions });

    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeDefined();
    expect(screen.queryByText("You cannot open this area")).toBeNull();
  });

  it.each(["/servers", "/access", "/audit"])("explains %s to a user without its permission", async (path) => {
    const { test } = openConsole(path);

    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });

  it("shows German texts in German", async () => {
    openConsole("/connections", { language: "de" });

    expect(await screen.findByRole("heading", { level: 1, name: "Meine Verbindungen" })).toBeDefined();
  });

  it("reads the gateway through the platform's fetch and refetches once per burst of gateway events", async () => {
    const { test, queryClient } = openConsole("");

    expect(await screen.findByText("The gateway is connected")).toBeDefined();
    const meUrl = `${window.location.origin}/api/mcp-gateway/v1/me`;
    expect(test.requests.map((request) => request.url)).toEqual([meUrl]);
    const otherSession = ["fundus-mcp-gateway", "ten_other", "usr_other", "me", "get"];
    queryClient.setQueryData(otherSession, { id: "usr_other" });

    act(() => void test.emit({ type: "platform.user_invited" }));
    act(() => {
      for (let call = 0; call < 20; call += 1) test.emit({ type: "mcp_gateway.tool_called" });
    });

    await waitFor(() => expect(test.requests.map((request) => request.url)).toEqual([meUrl, meUrl]));
    await new Promise((resolve) => setTimeout(resolve, eventRefetchDelayMs * 2));
    expect(test.requests).toHaveLength(2);
    expect(queryClient.getQueryState(otherSession)?.isInvalidated).toBe(false);
  });

  it("says when the gateway cannot be reached", async () => {
    openConsole("", { fetch: gatewayFetch(503) });

    expect((await screen.findByRole("alert")).textContent).toContain("The gateway cannot be reached");
  });
});
