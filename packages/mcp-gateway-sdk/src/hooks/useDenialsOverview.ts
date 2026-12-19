import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { OverviewRange } from "../interfaces/OverviewRange.ts";
import type { DenialsOverview } from "../interfaces/Overviews.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** What was blocked in a time range (`GET /v1/overview/denials`). */
export function useDenialsOverview(range?: OverviewRange): UseQueryResult<DenialsOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "denials", range ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.denials(range, { signal })),
  });
}
