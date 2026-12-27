import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IServer } from "../interfaces/IServer.ts";
import type { IServerFilter } from "../interfaces/IServerFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's servers (`GET /v1/servers`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of servers; `apiErrorOf(query.error)` tells why it failed.
 */
export function useServers(
  input: ISortedListSelection<IServerFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IServer>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.page({ ...input, signal })),
  });
}
