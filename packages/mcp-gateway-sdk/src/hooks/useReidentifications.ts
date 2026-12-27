import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IReidentification } from "../interfaces/IReidentification.ts";
import type { IReidentificationFilter } from "../interfaces/IReidentificationFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's re-identifications (`GET /v1/reidentifications`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of re-identifications; `apiErrorOf(query.error)` tells why it failed.
 */
export function useReidentifications(
  input: ISortedListSelection<IReidentificationFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IReidentification>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "reidentifications", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.reidentifications.page({ ...input, signal })),
  });
}
