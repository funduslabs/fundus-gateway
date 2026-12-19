import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IAuditRecord } from "../interfaces/IAuditRecord.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One audit record with the explanation of its decision (`GET /v1/audit-records/{id}`).
 *
 * @param id - The id of the audit record.
 * @returns The query of the audit record; `apiErrorOf(query.error)` tells why it failed.
 */
export function useAuditRecord(id: string): UseQueryResult<IAuditRecord> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "auditRecords", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.auditRecords.get(id, { signal })),
  });
}
