import { permissions, slug } from "@fundusstack/mcp-gateway-contracts";
import {
  createModulePagesRouter,
  createTestPlatform,
  type ICreateTestPlatformArgs,
  TestPlatformProvider,
} from "@fundusstack/module-sdk/testing";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { act, render } from "@testing-library/react";
import module from "../module.ts";
import { gatewayFetch } from "../../test/fixtures/services/gatewayFetch.ts";

/**
 * Registers the module configuration in a test platform with the host's
 * checks, mounts its pages below `/mcp-gateway` as the host does and opens
 * `path`. The user holds `mcp-gateway.use`, without which the module is off,
 * and `options.permissions`. Requests are answered by `options.fetch`, by
 * default `gatewayFetch()`.
 * @param path The path below `/mcp-gateway`, with search parameters.
 * @param options The test platform's arguments.
 * @returns The test platform, the query client and the router.
 */
export async function openConsole(path: string, options: Omit<ICreateTestPlatformArgs, "module"> = {}) {
  const test = createTestPlatform({
    fetch: gatewayFetch(),
    ...options,
    permissions: [permissions.use, ...(options.permissions ?? [])],
    module: { slug, name: "MCP Gateway", version: module.version },
  });
  const { router, queryClient } = await createModulePagesRouter({ module, platform: test, path });
  await act(async () => {
    render(
      <TestPlatformProvider platform={test}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </TestPlatformProvider>,
    );
  });
  return { test, queryClient, router };
}
