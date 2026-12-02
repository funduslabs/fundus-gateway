import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import { mcpGatewayQueryKey, type McpGatewayQueryScope } from "@funduslabs/mcp-gateway-sdk/react";
import { useEvents } from "@funduslabs/module-sdk";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Refetches the gateway's answers of this session whenever an event of the
 * gateway arrives (`mcp_gateway.*`). The realtime channel may miss events,
 * so events only trigger a refetch through the API; they are never read as
 * data.
 */
export function useGatewayEvents(scope: McpGatewayQueryScope): void {
  const queryClient = useQueryClient();
  useEvents(`${eventPrefix}.*`, () => {
    void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope) });
  });
}
