import type { Platform } from "@funduslabs/module-sdk";
import { type CreateTestPlatformOptions, TestPlatformProvider } from "@funduslabs/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext, useState } from "react";
import de from "../locales/de.json";
import en from "../locales/en.json";

export type ConsoleTestProviderProps = Omit<CreateTestPlatformOptions, "translations" | "product"> & {
  /** A platform of `createTestPlatform`; otherwise one is created from the options. */
  readonly platform?: Platform;
  /** Where the router starts, with its search parameters; `/` by default. */
  readonly initialPath?: string;
  readonly children?: ReactNode;
};

/** The children of the provider, which the router's only route renders. */
const PageContext = createContext<ReactNode>(null);

/** The router's only route: whatever the provider wraps. */
function RenderPage() {
  return <>{useContext(PageContext)}</>;
}

/**
 * What the host gives a console page, for tests and stories: a query
 * client, the platform object of the product `mcp-gateway` with the
 * console's English and German texts, and a router, so links render; a
 * followed link changes nothing but the router's memory history. Without
 * `fetch`, the platform's requests go to the browser's `fetch`, which
 * MSW answers.
 */
export function ConsoleTestProvider({
  children,
  initialPath = "/",
  fetch = (request) => globalThis.fetch(request),
  ...options
}: ConsoleTestProviderProps) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [router] = useState(() =>
    createRouter({
      routeTree: createRootRoute({ component: RenderPage, notFoundComponent: RenderPage }),
      history: createMemoryHistory({ initialEntries: [initialPath] }),
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TestPlatformProvider
        {...options}
        fetch={fetch}
        product={{ slug: "mcp-gateway" }}
        translations={{ en, de }}
      >
        <PageContext.Provider value={children}>
          <RouterProvider router={router} />
        </PageContext.Provider>
      </TestPlatformProvider>
    </QueryClientProvider>
  );
}
