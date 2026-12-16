import { mcpGatewayQueryKey } from "@fundusstack/mcp-gateway-sdk/react";
import { createTestPlatform, TestPlatformProvider } from "@fundusstack/module-sdk/testing";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { eventRefetchDelayMs } from "../constants/eventRefetchDelayMs.ts";
import { useGatewayProbeQuery } from "../hooks/useGatewayProbeQuery.ts";
import { GatewayEvents } from "./GatewayEvents.tsx";

afterEach(cleanup);

const scope = { tenantId: "ten_test", principalId: "usr_test" };

/** A query of the gateway's answers of the session, read by `read`. */
function GatewayAnswer({ read }: { readonly read: () => number }) {
  const answer = useGatewayProbeQuery(scope, read);
  return <p>{`Read ${answer.data ?? 0} times`}</p>;
}

describe("GatewayEvents", () => {
  it("refetches the session's answers once per burst of gateway events, and no other session's", async () => {
    const test = createTestPlatform({ module: { slug: "mcp-gateway" } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const read = vi.fn<() => number>();
    read.mockImplementation(() => read.mock.calls.length);
    const otherSession = [...mcpGatewayQueryKey({ tenantId: "ten_other", principalId: "usr_other" }), "me"];
    queryClient.setQueryData(otherSession, { id: "usr_other" });
    render(
      <TestPlatformProvider platform={test}>
        <QueryClientProvider client={queryClient}>
          <GatewayEvents scope={scope} />
          <GatewayAnswer read={read} />
        </QueryClientProvider>
      </TestPlatformProvider>,
    );
    expect(await screen.findByText("Read 1 times")).toBeDefined();

    act(() => void test.emit({ type: "platform.user.invited" }));
    act(() => {
      for (let call = 0; call < 20; call += 1) test.emit({ type: "mcp-gateway.server.approved" });
    });

    expect(await screen.findByText("Read 2 times")).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, eventRefetchDelayMs * 2));
    expect(read).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryState(otherSession)?.isInvalidated).toBe(false);
    // Every type of the contracts package is a server event type the bus takes.
    expect(test.errors).toEqual([]);
  });
});
