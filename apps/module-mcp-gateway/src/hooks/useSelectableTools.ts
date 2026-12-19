import { collect, type IServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { useQueries } from "@tanstack/react-query";
import { PAGE_SIZE } from "../constants/PAGE_SIZE.ts";
import type { ISelectableTools } from "../interfaces/ISelectableTools.ts";

/**
 * The tools a virtual server may newly select: those of the approved
 * servers among `servers`, read whole per server.
 * @param servers The servers whose approved ones offer their tools.
 * @returns Where the tools stand, and the tools read so far.
 */
export function useSelectableTools(servers: readonly IServer[]): ISelectableTools {
  const { client, ...scope } = useMcpGatewayClient();
  const approved = servers.filter((server) => server.status === "approved");
  const results = useQueries({
    queries: approved.map((server) => ({
      queryKey: mcpGatewayQueryKey(scope, "servers", "tools", server.id, "all"),
      queryFn: async () =>
        valueOrThrow(
          await collect(client.servers.tools(server.id).list({ sort: "name", pageSize: PAGE_SIZE })),
        ),
    })),
  });
  return {
    isPending: results.some((result) => result.isPending),
    isError: results.some((result) => result.isError),
    refetch: () => {
      for (const result of results) void result.refetch();
    },
    servers: approved.flatMap((server, index) => {
      const tools = results[index]?.data ?? [];
      return tools.length === 0 ? [] : [{ server, tools }];
    }),
  };
}
