import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import type { IVirtualServerToolRows } from "../interfaces/IVirtualServerToolRows.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";
import { unavailabilityOf } from "../services/unavailabilityOf.ts";

/**
 * The tools of a virtual server with their servers and whether clients see
 * them: a tool of a server that is not approved, or whose definition is not
 * approved, is unavailable.
 * @param virtualServer The virtual server.
 * @returns The rows of the tools table and the state of reading them.
 */
export function useVirtualServerToolRows(virtualServer: IVirtualServer): IVirtualServerToolRows {
  const i18n = useI18n();
  const servers = useAllServers();
  // The definitions' approval: a tool whose definition is not approved is not served either.
  const selectable = useSelectableTools(servers.data ?? []);
  const definitions = new Map(
    selectable.servers.flatMap(({ tools }) => tools.map((tool) => [tool.id, tool] as const)),
  );
  const rows: IToolRow[] = virtualServer.tools.map((tool) => ({
    tool,
    serverName: servers.data?.find((server) => server.id === tool.serverId)?.name ?? "",
    unavailable: unavailabilityOf(
      { tool, servers: servers.data ?? [], toolStatus: definitions.get(tool.toolId)?.status },
      i18n,
    ),
    definition: definitions.get(tool.toolId),
    // "Available" only once the definition's approval is confirmed too.
    isUnknown: tool.isAvailable && !definitions.has(tool.toolId),
  }));
  return {
    rows,
    unavailableCount: rows.filter((row) => row.unavailable !== undefined).length,
    isError: servers.isError || selectable.isError,
    isLoading: servers.isPending || selectable.isPending,
    retry: () => {
      void servers.refetch();
      selectable.refetch();
    },
  };
}
