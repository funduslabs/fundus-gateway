import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { RecommendedPermissions } from "../interfaces/RecommendedPermissions.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** The recommended permissions of a server's template with their `etag` (`GET /v1/servers/{id}/recommended-permissions`). */
export function useRecommendedPermissions(id: string): UseQueryResult<RecommendedPermissions> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "recommendedPermissions", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.recommendedPermissions(id, { signal })),
  });
}
