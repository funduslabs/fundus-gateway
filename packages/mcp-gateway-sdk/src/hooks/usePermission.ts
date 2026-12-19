import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { VersionedPermission } from "../interfaces/VersionedPermission.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One grant with its `ETag` (`GET /v1/permissions/{id}`), for a revocation with `ifMatch`. */
export function usePermission(id: string): UseQueryResult<VersionedPermission> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.permissions.get(id, { signal })),
  });
}
