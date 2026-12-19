import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Reidentification } from "../interfaces/Reidentification.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One re-identification with its reason and decision, never the identity
 * (`GET /v1/reidentifications/{id}`). The reveal is a command, not a query:
 * call `client.reidentifications.reveal` once and do not cache its answer.
 */
export function useReidentification(id: string): UseQueryResult<Reidentification> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "reidentifications", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.reidentifications.get(id, { signal })),
  });
}
