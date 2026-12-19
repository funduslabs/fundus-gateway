import { collect, type IPermission, type IPermissionFilter } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";

/**
 * Every grant matching `filter`, newest first (`mcp-gateway.manage_servers`).
 * @param filter The filter of the grants.
 * @returns The query of the grants.
 */
export function useAllPermissions(filter: IPermissionFilter): UseQueryResult<readonly IPermission[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "all", filter),
    queryFn: async () =>
      valueOrThrow(
        await collect(client.permissions.list({ filter, sort: "-createdAt", pageSize: PAGE_SIZE })),
      ),
  });
}
