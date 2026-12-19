import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Approval } from "../interfaces/Approval.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One approval request with its snapshot and decisions (`GET /v1/approvals/{id}`). */
export function useApproval(id: string): UseQueryResult<Approval> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "approvals", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.approvals.get(id, { signal })),
  });
}
