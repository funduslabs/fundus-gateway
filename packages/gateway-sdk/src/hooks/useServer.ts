import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedServer } from "../interfaces/IVersionedServer.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One server with its `ETag` (`GET /v1/servers/{id}`), for a change with `ifMatch`.
 *
 * @param id - The id of the server.
 * @returns The query of the server with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useServer(id: string): UseQueryResult<IVersionedServer> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "servers", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.get(id, { signal })),
  });
}
