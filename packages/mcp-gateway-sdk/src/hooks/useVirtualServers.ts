import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVirtualServer } from "../interfaces/IVirtualServer.ts";
import type { IVirtualServerFilter } from "../interfaces/IVirtualServerFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's virtual servers (`GET /v1/virtual-servers`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of virtual servers; `apiErrorOf(query.error)` tells why it failed.
 */
export function useVirtualServers(
  input: ISortedListSelection<IVirtualServerFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IVirtualServer>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.virtualServers.page({ ...input, signal })),
  });
}
