import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import type { IUsageOverview } from "../interfaces/IUsageOverview.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * The calls of a time range per server and virtual server (`GET /v1/overview/usage`).
 *
 * @param range - The time range to count; without it, the gateway's default range.
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function useUsageOverview(range?: IOverviewRange): UseQueryResult<IUsageOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "usage", range ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.usage(range, { signal })),
  });
}
