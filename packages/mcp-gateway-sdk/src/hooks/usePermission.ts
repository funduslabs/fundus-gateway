import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedPermission } from "../interfaces/IVersionedPermission.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One grant with its `ETag` (`GET /v1/permissions/{id}`), for a revocation with `ifMatch`.
 *
 * @param id - The id of the grant.
 * @returns The query of the grant with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function usePermission(id: string): UseQueryResult<IVersionedPermission> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.permissions.get(id, { signal })),
  });
}
