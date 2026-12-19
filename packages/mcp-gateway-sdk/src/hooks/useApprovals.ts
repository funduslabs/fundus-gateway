import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Approval } from "../interfaces/Approval.ts";
import type { ApprovalFilter } from "../interfaces/ApprovalFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's approval requests (`GET /v1/approvals`); pass the page's `after` for the next one. */
export function useApprovals(
  input: SortedListInput<ApprovalFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<Approval>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "approvals", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.approvals.page({ ...input, signal })),
  });
}
