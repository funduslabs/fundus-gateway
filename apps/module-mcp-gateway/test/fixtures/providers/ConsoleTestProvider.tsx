import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { TestPlatformProvider } from "@fundusstack/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext, useState } from "react";
import { ConsoleI18nProvider } from "../../../src/providers/ConsoleI18nProvider.tsx";
import { createConsoleTranslations } from "../../../src/services/createConsoleTranslations.ts";
import { RoutePending } from "../../../src/components/RoutePending.tsx";
import type { IConsoleTestProviderProps } from "../interfaces/IConsoleTestProviderProps.ts";
import en from "../../../src/locales/en/translation.json";
import { storyRootRoute } from "../routes/storyRootRoute.tsx";

/** The children of the provider, which the router's only route renders. */
const PageContext = createContext<ReactNode>(null);

/** The router's only route: whatever the provider wraps. */
function RenderPage() {
  return <>{useContext(PageContext)}</>;
}

/**
 * What the host and the console's layout give a console page, for tests
 * and stories: a query client, the test platform of the module
 * `mcp-gateway`, the console's English and German texts in the platform's
 * language, and a router, so links render; a
 * followed link changes nothing but the router's memory history. Without
 * `fetch`, the platform's requests go to the browser's `fetch`, which
 * MSW answers.
 * @param props The test platform or its arguments, the path and the page.
 * @returns The page with what the host gives it.
 */
export function ConsoleTestProvider({
  children,
  initialPath = "/",
  fetch = (request) => globalThis.fetch(request),
  ...options
}: IConsoleTestProviderProps) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [translations] = useState(() =>
    createConsoleTranslations(en, () =>
      import("../../../src/locales/de/translation.json").then((file) => file.default),
    ),
  );
  const [router] = useState(() =>
    createRouter({
      routeTree: storyRootRoute(RenderPage),
      history: createMemoryHistory({ initialEntries: [initialPath] }),
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TestPlatformProvider {...options} fetch={fetch} module={{ slug: SLUG, name: "MCP Gateway" }}>
        <ConsoleI18nProvider translations={translations} fallback={<RoutePending />}>
          <PageContext.Provider value={children}>
            <RouterProvider router={router} />
          </PageContext.Provider>
        </ConsoleI18nProvider>
      </TestPlatformProvider>
    </QueryClientProvider>
  );
}
