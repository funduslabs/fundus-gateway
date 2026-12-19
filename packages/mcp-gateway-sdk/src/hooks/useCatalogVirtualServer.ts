import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ICatalogVirtualServer } from "../interfaces/ICatalogVirtualServer.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One virtual server of the catalog with the caller's access to its tools (`GET /v1/catalog/virtual-servers/{id}`).
 *
 * @param id - The id of the virtual server of the catalog.
 * @returns The query of the virtual server; `apiErrorOf(query.error)` tells why it failed.
 */
export function useCatalogVirtualServer(id: string): UseQueryResult<ICatalogVirtualServer> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "catalog-virtual-servers", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.catalog.get(id, { signal })),
  });
}
