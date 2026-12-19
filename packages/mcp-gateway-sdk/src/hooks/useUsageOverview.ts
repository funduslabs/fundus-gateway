import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { OverviewRange } from "../interfaces/OverviewRange.ts";
import type { UsageOverview } from "../interfaces/Overviews.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** The calls of a time range per server and virtual server (`GET /v1/overview/usage`). */
export function useUsageOverview(range?: OverviewRange): UseQueryResult<UsageOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "usage", range ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.usage(range, { signal })),
  });
}
