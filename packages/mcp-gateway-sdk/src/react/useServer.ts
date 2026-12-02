import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { VersionedServer } from "../interfaces/VersionedServer.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/** One server with its `ETag` (`GET /v1/servers/{id}`), for a change with `ifMatch`. */
export function useServer(id: string): UseQueryResult<VersionedServer> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "get", id),
    queryFn: ({ signal }) => client.servers.get(id, { signal }),
  });
}
