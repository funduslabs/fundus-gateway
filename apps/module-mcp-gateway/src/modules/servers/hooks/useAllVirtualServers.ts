import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { useQuery } from "@tanstack/react-query";
import { collect } from "../../../services/collect.ts";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";

/**
 * Every virtual server of the tenant by name, read page by page.
 * @returns The query of every virtual server.
 */
export function useAllVirtualServers() {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "all"),
    queryFn: () => collect(client.virtualServers.list({ sort: "name", pageSize: PAGE_SIZE })),
  });
}
