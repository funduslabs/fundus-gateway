import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IApproval } from "../interfaces/IApproval.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One approval request with its snapshot and decisions (`GET /v1/approvals/{id}`).
 *
 * @param id - The id of the approval request.
 * @returns The query of the approval request; `apiErrorOf(query.error)` tells why it failed.
 */
export function useApproval(id: string): UseQueryResult<IApproval> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "approvals", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.approvals.get(id, { signal })),
  });
}
