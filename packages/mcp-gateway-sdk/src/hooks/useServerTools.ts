import type { PageCursor, ResourcePage } from "@fundusstack/api-client";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Tool } from "../interfaces/Tool.ts";
import type { ToolListInput } from "../interfaces/ToolListInput.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** One page of the tools of a server (`GET /v1/servers/{id}/tools`); pass the page's `after` for the next one. */
export function useServerTools(
  id: string,
  input: ToolListInput & PageCursor = {},
): UseQueryResult<ResourcePage<Tool>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "tools", id, input),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.tools(id).page({ ...input, signal })),
  });
}
