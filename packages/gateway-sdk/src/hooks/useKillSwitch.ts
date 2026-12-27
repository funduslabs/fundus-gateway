import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedKillSwitch } from "../interfaces/IVersionedKillSwitch.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One kill switch with its `ETag` (`GET /v1/kill-switches/{id}`).
 *
 * @param id - The id of the kill switch.
 * @returns The query of the kill switch with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useKillSwitch(id: string): UseQueryResult<IVersionedKillSwitch> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "killSwitches", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.killSwitches.get(id, { signal })),
  });
}
