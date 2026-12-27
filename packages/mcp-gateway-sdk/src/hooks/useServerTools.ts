import type { IPageCursor, IResourcePage } from "@fundusstack/platform-sdk/api";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ITool } from "../interfaces/ITool.ts";
import type { IToolListSelection } from "../interfaces/IToolListSelection.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * One page of the tools of a server (`GET /v1/servers/{id}/tools`); pass the page's `after` for the next one.
 *
 * @param id - The id of the server whose tools to list.
 * @param input - The sort and page size, and the `after` of the page to read; the first page without it.
 * @returns The query of the page of tools; `apiErrorOf(query.error)` tells why it failed.
 */
export function useServerTools(
  id: string,
  input: IToolListSelection & IPageCursor = {},
): UseQueryResult<IResourcePage<ITool>> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "tools", id, input),
    queryFn: async ({ signal }) => valueOrThrow(await client.servers.tools(id).page({ ...input, signal })),
  });
}
