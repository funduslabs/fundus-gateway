import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { AuditRecord } from "../interfaces/AuditRecord.ts";
import type { AuditRecordFilter } from "../interfaces/AuditRecordFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's audit records (`GET /v1/audit-records`); pass the page's `after` for the next one. */
export function useAuditRecords(
  input: SortedListInput<AuditRecordFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<AuditRecord>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "auditRecords", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.auditRecords.page({ ...input, signal })),
  });
}
