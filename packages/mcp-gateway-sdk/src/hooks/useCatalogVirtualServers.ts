import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ICatalogFilter } from "../interfaces/ICatalogFilter.ts";
import type { ICatalogVirtualServer } from "../interfaces/ICatalogVirtualServer.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the catalog's virtual servers (`GET /v1/catalog/virtual-servers`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of virtual servers of the catalog; `apiErrorOf(query.error)` tells why it failed.
 */
export function useCatalogVirtualServers(
  input: ISortedListSelection<ICatalogFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<ICatalogVirtualServer>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "catalog-virtual-servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.catalog.page({ ...input, signal })),
  });
}
