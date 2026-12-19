import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IRecommendedPermissions } from "../interfaces/IRecommendedPermissions.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The recommended permissions of a server's template with their `etag` (`GET /v1/servers/{id}/recommended-permissions`).
 *
 * @param id - The id of the server whose recommendations to read.
 * @returns The query of the recommendations with their `etag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useRecommendedPermissions(id: string): UseQueryResult<IRecommendedPermissions> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "recommendedPermissions", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.recommendedPermissions(id, { signal })),
  });
}
