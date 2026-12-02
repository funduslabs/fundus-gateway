import type { Platform } from "@funduslabs/module-sdk";
import { type CreateTestPlatformOptions, TestPlatformProvider } from "@funduslabs/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import de from "../locales/de.json";
import en from "../locales/en.json";

export type ConsoleTestProviderProps = Omit<CreateTestPlatformOptions, "translations" | "product"> & {
  /** A platform of `createTestPlatform`; otherwise one is created from the options. */
  readonly platform?: Platform;
  readonly children?: ReactNode;
};

/**
 * What the host gives a console page, for tests and stories: a query
 * client and the platform object of the product `mcp-gateway` with the
 * console's English and German texts.
 */
export function ConsoleTestProvider({ children, ...options }: ConsoleTestProviderProps) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <TestPlatformProvider {...options} product={{ slug: "mcp-gateway" }} translations={{ en, de }}>
        {children}
      </TestPlatformProvider>
    </QueryClientProvider>
  );
}
