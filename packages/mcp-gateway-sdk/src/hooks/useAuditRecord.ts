import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { AuditRecord } from "../interfaces/AuditRecord.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One audit record with the explanation of its decision (`GET /v1/audit-records/{id}`). */
export function useAuditRecord(id: string): UseQueryResult<AuditRecord> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "auditRecords", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.auditRecords.get(id, { signal })),
  });
}
