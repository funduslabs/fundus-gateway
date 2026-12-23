import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IReadSettings } from "../interfaces/IReadSettings.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/**
 * The settings of the tenant's gateway with their `ETag` (`GET /v1/settings`), for a change with `ifMatch`.
 *
 * @returns The query of the settings; `apiErrorOf(query.error)` tells why it failed.
 */
export function useSettings(): UseQueryResult<IReadSettings> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "settings", "get"),
    queryFn: async ({ signal }) => valueOrThrow(await client.settings.get({ signal })),
  });
}
