import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IClientSetup } from "../interfaces/IClientSetup.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { useGatewayClient } from "./useGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * How MCP clients connect to a virtual server of the catalog (`GET /v1/catalog/virtual-servers/{id}/client-setup`).
 *
 * @param id - The id of the virtual server of the catalog to connect to.
 * @returns The query of the client setup; `apiErrorOf(query.error)` tells why it failed.
 */
export function useClientSetup(id: string): UseQueryResult<IClientSetup> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "client-setups", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.catalog.clientSetup(id, { signal })),
  });
}
