import { collect, type ITool } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";

/**
 * The tools of a server for the tool filter, once a server is chosen; none before.
 * @param serverId The chosen server, if any.
 * @returns The server's tools.
 */
export function useServerTools(serverId: string | undefined): readonly ITool[] {
  const { client, ...scope } = useMcpGatewayClient();
  const tools = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "tools", serverId ?? "", "all"),
    queryFn: async () =>
      valueOrThrow(
        await collect(client.servers.tools(serverId!).list({ sort: "name", pageSize: PAGE_SIZE })),
      ),
    enabled: serverId !== undefined,
  });
  return serverId === undefined ? [] : (tools.data ?? []);
}
