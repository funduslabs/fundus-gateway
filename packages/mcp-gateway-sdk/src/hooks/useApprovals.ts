import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IApproval } from "../interfaces/IApproval.ts";
import type { IApprovalFilter } from "../interfaces/IApprovalFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's approval requests (`GET /v1/approvals`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of approval requests; `apiErrorOf(query.error)` tells why it failed.
 */
export function useApprovals(
  input: ISortedListSelection<IApprovalFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IApproval>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "approvals", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.approvals.page({ ...input, signal })),
  });
}
