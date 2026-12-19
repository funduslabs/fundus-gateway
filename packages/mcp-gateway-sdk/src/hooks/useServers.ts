import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Server } from "../interfaces/Server.ts";
import type { ServerFilter } from "../interfaces/ServerFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tenant's servers (`GET /v1/servers`); pass the page's `after` for the next one. */
export function useServers(
  input: SortedListInput<ServerFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<Server>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.page({ ...input, signal })),
  });
}
