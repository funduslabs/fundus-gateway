import { collect, type IVirtualServer } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";

/**
 * Every virtual server of the tenant by name, read page by page.
 * @returns The query of every virtual server.
 */
export function useAllVirtualServers(): UseQueryResult<IVirtualServer[]> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "virtual-servers", "all"),
    queryFn: async () =>
      valueOrThrow(await collect(client.virtualServers.list({ sort: "name", pageSize: PAGE_SIZE }))),
  });
}
