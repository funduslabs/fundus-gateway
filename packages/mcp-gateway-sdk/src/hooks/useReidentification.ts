import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IReidentification } from "../interfaces/IReidentification.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One re-identification with its reason and decision, never the identity
 * (`GET /v1/reidentifications/{id}`). The reveal is a command, not a query:
 * call `client.reidentifications.reveal` once and do not cache its answer.
 *
 * @param id - The id of the re-identification.
 * @returns The query of the re-identification; `apiErrorOf(query.error)` tells why it failed.
 */
export function useReidentification(id: string): UseQueryResult<IReidentification> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "reidentifications", "get", id),
    queryFn: async ({ signal }) => valueOrThrow(await client.reidentifications.get(id, { signal })),
  });
}
