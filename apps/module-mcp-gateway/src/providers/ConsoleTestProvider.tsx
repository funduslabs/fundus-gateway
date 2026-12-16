import { slug } from "@fundusstack/mcp-gateway-contracts";
import {
  type ICreateTestPlatformArgs,
  type ITestPlatform,
  TestPlatformProvider,
} from "@fundusstack/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext, useState } from "react";
import { ConsoleI18nProvider, createConsoleTranslations } from "./i18n.tsx";
import { RoutePending } from "../components/RoutePending.tsx";
import en from "../locales/en/translation.json";

/** The props of `ConsoleTestProvider`: the test platform or its arguments, the path and the page. */
export type ConsoleTestProviderProps = Omit<ICreateTestPlatformArgs, "module"> & {
  /** A test platform of `createTestPlatform`; otherwise one is created from the options. */
  readonly platform?: ITestPlatform;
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
 * What the host and the console's layout give a console page, for tests
 * and stories: a query client, the test platform of the module
 * `mcp-gateway`, the console's English and German texts in the platform's
 * language, and a router, so links render; a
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
  const [translations] = useState(() =>
    createConsoleTranslations(en, () =>
      import("../locales/de/translation.json").then((file) => file.default),
    ),
  );
  const [router] = useState(() =>
    createRouter({
      routeTree: createRootRoute({ component: RenderPage, notFoundComponent: RenderPage }),
      history: createMemoryHistory({ initialEntries: [initialPath] }),
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TestPlatformProvider {...options} fetch={fetch} module={{ slug, name: "MCP Gateway" }}>
        <ConsoleI18nProvider translations={translations} fallback={<RoutePending />}>
          <PageContext.Provider value={children}>
            <RouterProvider router={router} />
          </PageContext.Provider>
        </ConsoleI18nProvider>
      </TestPlatformProvider>
    </QueryClientProvider>
  );
}
