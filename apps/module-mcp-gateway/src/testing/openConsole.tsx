import { createModuleRoute } from "@funduslabs/module-sdk";
import { createTestPlatform, type CreateTestPlatformOptions } from "@funduslabs/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import de from "../locales/de.json";
import en from "../locales/en.json";
import routes from "../routes.tsx";
import { gatewayFetch } from "./gatewayFetch.ts";

/**
 * Mounts `./routes` below `/mcp-gateway` as `module-platform` does, with
 * `createModuleRoute` of the shared SDK, and opens `path`. Requests are
 * answered by `options.fetch`, by default `gatewayFetch()`.
 */
export function openConsole(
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
  return { test, queryClient, router };
}
