import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { ISimilarCallFilter } from "../interfaces/ISimilarCallFilter.ts";

/**
 * The filters to calls like a record: through its virtual server, to its
 * server or of its tool, each applied to the explorer's state without the
 * open record.
 * @param record The record.
 * @param search The explorer's state.
 * @returns The filters.
 */
export function similarCallFiltersOf(record: IAuditRecord, search: IAuditSearch): ISimilarCallFilter[] {
  const { record: _open, tool: _tool, ...listed } = search;
  return [
    {
      key: "virtualServer",
      value: record.virtualServerId,
      next: {
        ...(search.tool === undefined ? listed : { ...listed, tool: search.tool }),
        virtualServer: record.virtualServerId,
      },
    },
    // Another server's tool would match nothing, so a server drops the tool.
    ...(record.serverId === null
      ? []
      : [{ key: "server" as const, value: record.serverId, next: { ...listed, server: record.serverId } }]),
    ...(record.toolId === null || record.serverId === null
      ? []
      : [
          {
            key: "tool" as const,
            value: record.toolId,
            next: { ...listed, server: record.serverId, tool: record.toolId },
          },
        ]),
  ];
}
