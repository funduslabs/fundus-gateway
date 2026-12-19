import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { StoppedOverview } from "../interfaces/Overviews.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** What is stopped now (`GET /v1/overview/stopped`). */
export function useStoppedOverview(): UseQueryResult<StoppedOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "stopped"),
    queryFn: async ({ signal }) => valueOrThrow(await client.overview.stopped({ signal })),
  });
}
