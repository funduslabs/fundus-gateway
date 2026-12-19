import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { VirtualServer } from "../interfaces/VirtualServer.ts";
import type { VirtualServerFilter } from "../interfaces/VirtualServerFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's virtual servers (`GET /v1/virtual-servers`); pass the page's `after` for the next one. */
export function useVirtualServers(
  input: SortedListInput<VirtualServerFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<VirtualServer>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.virtualServers.page({ ...input, signal })),
  });
}
