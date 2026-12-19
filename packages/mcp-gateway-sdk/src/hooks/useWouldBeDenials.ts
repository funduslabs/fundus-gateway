import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IWouldBeDenialsFilter } from "../interfaces/IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsSummary } from "../interfaces/IWouldBeDenialsSummary.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What enforcement would have blocked in a time range (`GET /v1/would-be-denials`).
 *
 * @param filter - The time range, the servers and the grouping; without it, the seven days before now per tool.
 * @returns The query of the groups and totals over the whole range; `apiErrorOf(query.error)` tells why it failed.
 */
export function useWouldBeDenials(filter?: IWouldBeDenialsFilter): UseQueryResult<IWouldBeDenialsSummary> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "audit", "wouldBeDenials", filter ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.audit.wouldBeDenials(filter, { signal })),
  });
}
