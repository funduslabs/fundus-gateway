import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IReadSettings } from "../interfaces/IReadSettings.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";
import { useGatewayClient } from "./useGatewayClient.ts";

/**
 * The settings of the tenant's gateway with their `ETag` (`GET /v1/settings`), for a change with `ifMatch`.
 *
 * @returns The query of the settings; `apiErrorOf(query.error)` tells why it failed.
 */
export function useSettings(): UseQueryResult<IReadSettings> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "settings", "get"),
    queryFn: async ({ signal }) => valueOrThrow(await client.settings.get({ signal })),
  });
}
