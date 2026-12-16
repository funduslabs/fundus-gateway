import { mcpGatewayQueryKey } from "@fundusstack/mcp-gateway-sdk/react";
import type { QueryClient } from "@tanstack/react-query";

/**
 * Refetches what a change of access may have changed: the grants and every
 * permission check, the kill switches, and the servers and virtual servers
 * whose tools a kill switch or observe mode makes (un)available.
 * @param queryClient The query client of the session.
 * @param scope The tenant and principal of the session's gateway queries.
 */
export async function refetchAccess(
  queryClient: QueryClient,
  scope: Parameters<typeof mcpGatewayQueryKey>[0],
): Promise<void> {
  await Promise.all(
    ["permissions", "killSwitches", "servers", "virtual-servers", "audit", "overview"].map((resource) =>
      queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, resource) }),
    ),
  );
}
