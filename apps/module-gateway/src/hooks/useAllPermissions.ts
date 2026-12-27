import { collect, type IPermission, type IPermissionFilter } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";

/**
 * Every grant matching `filter`, newest first (`gateway.manage_servers`).
 * @param filter The filter of the grants.
 * @returns The query of the grants.
 */
export function useAllPermissions(filter: IPermissionFilter): UseQueryResult<readonly IPermission[]> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "permissions", "all", filter),
    queryFn: async () =>
      valueOrThrow(
        await collect(client.permissions.list({ filter, sort: "-createdAt", pageSize: PAGE_SIZE })),
      ),
  });
}
