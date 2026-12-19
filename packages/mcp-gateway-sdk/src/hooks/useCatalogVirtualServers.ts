import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { CatalogFilter } from "../interfaces/CatalogFilter.ts";
import type { CatalogVirtualServer } from "../interfaces/CatalogVirtualServer.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the catalog's virtual servers (`GET /v1/catalog/virtual-servers`); pass the page's `after` for the next one. */
export function useCatalogVirtualServers(
  input: SortedListInput<CatalogFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<CatalogVirtualServer>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "catalog-virtual-servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.catalog.page({ ...input, signal })),
  });
}
