import { useMcpGatewayClient, mcpGatewayQueryKey } from "@fundusstack/mcp-gateway-sdk/react";
import { useQuery } from "@tanstack/react-query";
import { collect } from "../../../services/collect.ts";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";
import type { Tool } from "@fundusstack/mcp-gateway-sdk";
import { useAllServers } from "../../../hooks/useAllServers.ts";

/** The names of servers and virtual servers by id, as far as the session may read them. */
export interface AuditNames {
  readonly server: (id: string) => string | undefined;
  readonly virtualServer: (id: string) => string | undefined;
  /** The servers and virtual servers the session may read, for the filters. */
  readonly servers: readonly { readonly id: string; readonly name: string }[];
  readonly virtualServers: readonly { readonly id: string; readonly name: string }[];
}

/**
 * Names the servers and virtual servers of audit records. Their lists need
 * other permissions than the audit log and are empty without them (api.md
 * rule 4); then records show the ids.
 */
export function useAuditNames(): AuditNames {
  const { client, ...scope } = useMcpGatewayClient();
  const servers = useAllServers();
  const virtualServers = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtualServers", "all"),
    queryFn: () => collect(client.virtualServers.list({ sort: "name", pageSize: PAGE_SIZE })),
  });
  const serverList = servers.data ?? [];
  const virtualServerList = virtualServers.data ?? [];
  return {
    server: (id) => serverList.find((server) => server.id === id)?.name,
    virtualServer: (id) => virtualServerList.find((virtualServer) => virtualServer.id === id)?.name,
    servers: serverList,
    virtualServers: virtualServerList,
  };
}

/** The tools of a server for the tool filter, once a server is chosen; none before. */
export function useServerTools(serverId: string | undefined): readonly Tool[] {
  const { client, ...scope } = useMcpGatewayClient();
  const tools = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "servers", "tools", serverId ?? "", "all"),
    queryFn: () => collect(client.servers.tools(serverId!).list({ sort: "name", pageSize: PAGE_SIZE })),
    enabled: serverId !== undefined,
  });
  return serverId === undefined ? [] : (tools.data ?? []);
}
