import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IStoppedOverview } from "../interfaces/IStoppedOverview.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * What is stopped now (`GET /v1/overview/stopped`).
 *
 * @returns The query of the overview; `apiErrorOf(query.error)` tells why it failed.
 */
export function useStoppedOverview(): UseQueryResult<IStoppedOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "stopped"),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.stopped({ signal })),
  });
}
