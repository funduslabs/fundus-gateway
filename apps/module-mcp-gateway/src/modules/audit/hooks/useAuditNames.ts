import { collect } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { useQuery } from "@tanstack/react-query";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import type { IAuditNames } from "../interfaces/IAuditNames.ts";

/**
 * Names the servers and virtual servers of audit records. Their lists need
 * other permissions than the audit log and are empty without them (api.md
 * rule 4); then records show the ids. While the lists are read, a name is "…".
 * @returns The names of servers and virtual servers by id.
 */
export function useAuditNames(): IAuditNames {
  const { client, ...scope } = useMcpGatewayClient();
  const servers = useAllServers();
  const virtualServers = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtualServers", "all"),
    queryFn: async () =>
      valueOrThrow(await collect(client.virtualServers.list({ sort: "name", pageSize: PAGE_SIZE }))),
  });
  const serverList = servers.data ?? [];
  const virtualServerList = virtualServers.data ?? [];
  return {
    server: (id) => (servers.isLoading ? "…" : serverList.find((server) => server.id === id)?.name),
    virtualServer: (id) =>
      virtualServers.isLoading
        ? "…"
        : virtualServerList.find((virtualServer) => virtualServer.id === id)?.name,
    servers: serverList,
    virtualServers: virtualServerList,
  };
}
