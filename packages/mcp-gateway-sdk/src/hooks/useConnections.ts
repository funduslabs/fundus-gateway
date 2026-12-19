import type { PageCursor, ResourcePage, SortedListInput } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Connection } from "../interfaces/Connection.ts";
import type { ConnectionFilter } from "../interfaces/ConnectionFilter.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the caller's connections (`GET /v1/connections`); pass the page's `after` for the next one. */
export function useConnections(
  input: SortedListInput<ConnectionFilter> & PageCursor = {},
): UseQueryResult<ResourcePage<Connection>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "connections", "page", input),
    queryFn: async ({ signal }) => valueOrThrow(await client.connections.page({ ...input, signal })),
  });
}
