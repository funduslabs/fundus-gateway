import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { VersionedKillSwitch } from "../interfaces/VersionedKillSwitch.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/** One kill switch with its `ETag` (`GET /v1/kill-switches/{id}`). */
export function useKillSwitch(id: string): UseQueryResult<VersionedKillSwitch> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "killSwitches", "get", id),
    queryFn: ({ signal }) => client.killSwitches.get(id, { signal }),
  });
}
