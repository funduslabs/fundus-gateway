import { collect, type IServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";

/**
 * Every server of the tenant, whatever its status, by name: the names and
 * statuses the virtual servers' tools are shown with.
 * @returns The query of the servers.
 */
export function useAllServers(): UseQueryResult<readonly IServer[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "all"),
    queryFn: async () =>
      valueOrThrow(await collect(client.servers.list({ sort: "name", pageSize: PAGE_SIZE }))),
  });
}
