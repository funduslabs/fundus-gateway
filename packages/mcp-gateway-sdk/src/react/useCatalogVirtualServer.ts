import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { CatalogVirtualServer } from "../interfaces/CatalogVirtualServer.ts";
import { mcpGatewayQueryKey } from "./mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/** One virtual server of the catalog with the caller's access to its tools (`GET /v1/catalog/virtual-servers/{id}`). */
export function useCatalogVirtualServer(id: string): UseQueryResult<CatalogVirtualServer> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "catalog-virtual-servers", "get", id),
    queryFn: ({ signal }) => client.catalog.get(id, { signal }),
  });
}
