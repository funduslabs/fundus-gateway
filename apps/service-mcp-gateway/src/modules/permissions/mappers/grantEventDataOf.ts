import type { GrantRow } from "../interfaces/GrantRow.ts";

/** The data of `mcp_gateway.permission_granted` and `…_revoked` (contracts' event catalogue). */
export function grantEventDataOf(row: GrantRow): Record<string, unknown> {
  return {
    permissionId: row.id,
    serverId: row.serverId,
    objectType: row.toolId === null ? "server" : "tool",
    objectId: row.toolId ?? row.serverId,
    access: row.access,
    subjectType: row.subjectType,
    subjectId: row.subjectId,
    includeSubteams: row.includeSubteams,
  };
}
