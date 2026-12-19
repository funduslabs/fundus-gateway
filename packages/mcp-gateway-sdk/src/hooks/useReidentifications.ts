import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Reidentification } from "../interfaces/Reidentification.ts";
import type { ReidentificationFilter } from "../interfaces/ReidentificationFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's re-identifications (`GET /v1/reidentifications`); pass the page's `after` for the next one. */
export function useReidentifications(
  input: SortedListInput<ReidentificationFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<Reidentification>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "reidentifications", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.reidentifications.page({ ...input, signal })),
  });
}
