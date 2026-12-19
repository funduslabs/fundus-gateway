import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import type { IDenialsOverview } from "../interfaces/IDenialsOverview.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What was blocked in a time range (`GET /v1/overview/denials`).
 *
 * @param range - The time range to count; without it, the gateway's default range.
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function useDenialsOverview(range?: IOverviewRange): UseQueryResult<IDenialsOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "denials", range ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.denials(range, { signal })),
  });
}
