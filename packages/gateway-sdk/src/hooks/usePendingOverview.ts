import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IPendingOverview } from "../interfaces/IPendingOverview.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What waits for the caller's decision (`GET /v1/overview/pending`).
 *
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function usePendingOverview(): UseQueryResult<IPendingOverview> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "overview", "pending"),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.pending({ signal })),
  });
}
