import type { ITourPlace, IVersionedTour } from "@fundusstack/mcp-gateway-sdk";
import {
  apiErrorOf,
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  valueOrThrow,
} from "@fundusstack/mcp-gateway-sdk/react";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * Stores where the person stands in the tour, based on the version read.
 * When another window went on meanwhile (`412`), its place is read again.
 * @returns The mutation.
 */
export function useSaveTour(): UseMutationResult<
  IVersionedTour,
  Error,
  { readonly tour: IVersionedTour; readonly place: ITourPlace }
> {
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const queryKey = mcpGatewayQueryKey(scope, "tour", "get");
  return useMutation({
    mutationFn: async ({ tour, place }) =>
      valueOrThrow(await client.tour.update(tour.id, place, { ifMatch: tour.etag })),
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
    onError: (error) => {
      if (apiErrorOf(error)?.status === 412) void queryClient.invalidateQueries({ queryKey });
    },
  });
}
