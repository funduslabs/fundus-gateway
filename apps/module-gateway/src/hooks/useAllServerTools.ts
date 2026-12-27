import { collect, type ITool } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";

/**
 * Every tool of one server, by name, as its last discovery or check listed them.
 * @param serverId The server.
 * @returns The query of its tools.
 */
export function useAllServerTools(serverId: string): UseQueryResult<readonly ITool[]> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "servers", "tools", serverId, "all"),
    queryFn: async () =>
      valueOrThrow(await collect(client.servers.tools(serverId).list({ sort: "name", pageSize: PAGE_SIZE }))),
  });
}
