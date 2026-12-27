import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import type { IDenialsOverview } from "../interfaces/IDenialsOverview.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What was blocked in a time range (`GET /v1/overview/denials`).
 *
 * @param range - The time range to count; without it, the gateway's default range.
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function useDenialsOverview(range?: IOverviewRange): UseQueryResult<IDenialsOverview> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "overview", "denials", range ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.denials(range, { signal })),
  });
}
