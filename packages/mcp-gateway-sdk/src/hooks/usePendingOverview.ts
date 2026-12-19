import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IPendingOverview } from "../interfaces/IPendingOverview.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What waits for the caller's decision (`GET /v1/overview/pending`).
 *
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function usePendingOverview(): UseQueryResult<IPendingOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "pending"),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.pending({ signal })),
  });
}
