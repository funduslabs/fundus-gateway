import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IVersionedTour } from "../interfaces/IVersionedTour.ts";
import { gatewayQueryKey } from "../services/gatewayQueryKey.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";
import { useGatewayClient } from "./useGatewayClient.ts";

/**
 * How far the caller got in the guided tour (`GET /v1/me/tour`).
 *
 * @returns The query of the tour with its `ETag`; `apiErrorOf(query.error)` tells why it failed.
 */
export function useTour(): UseQueryResult<IVersionedTour> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "tour", "get"),
    queryFn: async ({ signal }) => valueOrThrow(await client.tour.get({ signal })),
  });
}
