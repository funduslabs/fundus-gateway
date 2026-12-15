import type { Server, Tool } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { type UseQueryResult, useQueries, useQuery } from "@tanstack/react-query";
import { collect, PAGE_SIZE } from "../../console/readAll.ts";

/**
 * Every server of the tenant, whatever its status, by name: the names and
 * statuses the virtual servers' tools are shown with.
 */
export function useAllServers(): UseQueryResult<readonly Server[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "all"),
    queryFn: () => collect(client.servers.list({ sort: "name", pageSize: PAGE_SIZE })),
  });
}

/** Every tool of one server, by name, as its last discovery or check listed them. */
export function useAllServerTools(serverId: string): UseQueryResult<readonly Tool[]> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "tools", serverId, "all"),
    queryFn: () => collect(client.servers.tools(serverId).list({ sort: "name", pageSize: PAGE_SIZE })),
  });
}

/** The tools of one server, as its last discovery found them. */
export interface ServerTools {
  readonly server: Server;
  readonly tools: readonly Tool[];
}

/** Where the tools of the approved servers stand: still loading, failed, or all read. */
export interface SelectableTools {
  readonly isPending: boolean;
  readonly isError: boolean;
  /** Reads the tools again. */
  readonly refetch: () => void;
  /** The approved servers that have tools, each with its tools; complete only when nothing is pending. */
  readonly servers: readonly ServerTools[];
}

/**
 * The tools a virtual server may newly select: those of the approved
 * servers among `servers`, read whole per server.
 */
export function useSelectableTools(servers: readonly Server[]): SelectableTools {
  const { client, ...scope } = useMcpGatewayClient();
  const approved = servers.filter((server) => server.status === "approved");
  const results = useQueries({
    queries: approved.map((server) => ({
      queryKey: mcpGatewayQueryKey(scope, "servers", "tools", server.id, "all"),
      queryFn: () => collect(client.servers.tools(server.id).list({ sort: "name", pageSize: PAGE_SIZE })),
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
