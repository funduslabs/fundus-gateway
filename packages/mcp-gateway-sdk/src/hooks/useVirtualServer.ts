import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedVirtualServer } from "../interfaces/IVersionedVirtualServer.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One virtual server with its tools and `ETag` (`GET /v1/virtual-servers/{id}`), for a change with `ifMatch`.
 *
 * @param id - The id of the virtual server.
 * @returns The query of the virtual server with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useVirtualServer(id: string): UseQueryResult<IVersionedVirtualServer> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.virtualServers.get(id, { signal })),
  });
}
