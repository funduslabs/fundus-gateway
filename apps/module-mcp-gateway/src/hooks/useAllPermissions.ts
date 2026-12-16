import type { Permission, PermissionFilter } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";
import { collect } from "../services/collect.ts";

/**
 * Every grant matching `filter`, newest first (`mcp-gateway.manage_servers`).
 * @param filter The filter of the grants.
 * @returns The query of the grants.
 */
export function useAllPermissions(filter: PermissionFilter): UseQueryResult<readonly Permission[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "all", filter),
    queryFn: () => collect(client.permissions.list({ filter, sort: "-createdAt", pageSize: PAGE_SIZE })),
  });
}
