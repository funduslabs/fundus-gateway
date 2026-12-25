import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedTour } from "../interfaces/IVersionedTour.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";

/**
 * How far the caller got in the guided tour (`GET /v1/me/tour`).
 *
 * @returns The query of the tour with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTour(): UseQueryResult<IVersionedTour> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "tour", "get"),
    queryFn: async ({ signal }) => valueOrThrow(await client.tour.get({ signal })),
  });
}
