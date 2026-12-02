// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createMcpGatewayClient, moduleFetch } from "../index.ts";
import { McpGatewayClientProvider, mcpGatewayQueryKey, useMcpGatewayClient, useMe } from "./index.ts";

/** Renders the hooks under a fresh query client and a client whose `fetch` is an in-memory gateway. */
function setup(
  principalId = "usr_1",
  answeredPrincipalId = principalId,
  answeredTenantId = "ten_A1",
): {
  wrapper: (props: { children: ReactNode }) => ReactNode;
  requests: URL[];
  queryClient: QueryClient;
} {
  const requests: URL[] = [];
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createMcpGatewayClient({
    tenantUrl: location.origin,
    transport: moduleFetch(async (request) => {
      const url = new URL(request.url);
      requests.push(url);
      return url.pathname === "/api/mcp-gateway/v1/me"
        ? Response.json({
            data: {
              type: "callers",
              id: answeredPrincipalId,
              attributes: { tenantId: answeredTenantId, principalType: "user", actingClientId: null },
            },
          })
        : new Response(null, { status: 404 });
    }),
  });
  const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(McpGatewayClientProvider, { client, tenantId: "ten_A1", principalId }, children),
    );
  return { wrapper, requests, queryClient };
}

describe("@funduslabs/mcp-gateway-sdk/react", () => {
  it("reads the caller", async () => {
    const { wrapper, requests } = setup();
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      id: "usr_1",
      tenantId: "ten_A1",
      principalType: "user",
      actingClientId: null,
    });
    expect(requests.map((url) => url.origin)).toEqual([location.origin]);
  });

  it("keys every query by the tenant and the principal", async () => {
    const { wrapper, queryClient } = setup("usr_2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const key = mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_2" }, "me", "get");
    expect(key).toEqual(["fundus-mcp-gateway", "ten_A1", "usr_2", "me", "get"]);
    expect(queryClient.getQueryData(key)).toMatchObject({ id: "usr_2" });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("refuses an answer for another principal instead of caching it under the provider's key", async () => {
    const { wrapper, queryClient } = setup("usr_1", "usr_2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toMatchObject({ code: "unauthenticated" });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("refuses an answer for another tenant instead of caching it under the provider's key", async () => {
    const { wrapper, queryClient } = setup("usr_1", "usr_1", "ten_B2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toMatchObject({ code: "unauthenticated" });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("needs a provider", () => {
    expect(() => renderHook(() => useMcpGatewayClient())).toThrow(/McpGatewayClientProvider/u);
  });

  it("refuses a module client for another origin than the page's", () => {
    expect(() =>
      createMcpGatewayClient({
        tenantUrl: "https://elsewhere.example",
        transport: moduleFetch(async () => new Response()),
      }),
    ).toThrow(expect.objectContaining({ code: "forbidden" }));
  });
});
