import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { VersionedServerCredentials } from "../interfaces/VersionedServerCredentials.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** A server's credential configuration with its `ETag` (`GET /v1/servers/{id}/credentials`), for a change with `ifMatch`. */
export function useServerCredentials(id: string): UseQueryResult<VersionedServerCredentials> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "credentials", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.credentials(id, { signal })),
  });
}
