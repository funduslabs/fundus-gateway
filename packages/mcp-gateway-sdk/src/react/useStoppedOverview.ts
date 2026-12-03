import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { StoppedOverview } from "../interfaces/Overviews.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/** What is stopped now (`GET /v1/overview/stopped`). */
export function useStoppedOverview(): UseQueryResult<StoppedOverview> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "overview", "stopped"),
    queryFn: ({ signal }) => client.overview.stopped({ signal }),
  });
}
