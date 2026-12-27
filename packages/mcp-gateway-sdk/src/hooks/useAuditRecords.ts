import type { IPageCursor, IResourcePage, ISortedListSelection } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IAuditRecord } from "../interfaces/IAuditRecord.ts";
import type { IAuditRecordFilter } from "../interfaces/IAuditRecordFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tenant's audit records (`GET /v1/audit-records`); pass the page's `after` for the next one.
 *
 * @param input - The filter, sort and page size of the list, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of audit records; `apiErrorOf(query.error)` tells why it failed.
 */
export function useAuditRecords(
  input: ISortedListSelection<IAuditRecordFilter> & IPageCursor = {},
): UseQueryResult<IResourcePage<IAuditRecord>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "auditRecords", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.auditRecords.page({ ...input, signal })),
  });
}
