import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { WouldBeDenialsFilter } from "../interfaces/WouldBeDenialsFilter.ts";
import type { WouldBeDenialsSummary } from "../interfaces/WouldBeDenialsSummary.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** What enforcement would have blocked in a time range (`GET /v1/would-be-denials`). */
export function useWouldBeDenials(filter?: WouldBeDenialsFilter): UseQueryResult<WouldBeDenialsSummary> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "audit", "wouldBeDenials", filter ?? {}),
    queryFn: async ({ signal }) => valueOrThrow(await client.audit.wouldBeDenials(filter, { signal })),
  });
}
