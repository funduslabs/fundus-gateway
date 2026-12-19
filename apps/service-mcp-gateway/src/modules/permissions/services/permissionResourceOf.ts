import type { GrantRow } from "../../../interfaces/GrantRow.ts";
import type { PermissionResource } from "../interfaces/PermissionResource.ts";

/** Turns a grant row into its `permissions` resource; who granted it stays in the gateway and its events. */
export function permissionResourceOf(row: GrantRow): PermissionResource {
  return {
    type: "permissions",
    id: row.id,
    attributes: {
      access: row.access as PermissionResource["attributes"]["access"],
      subject: {
        type: row.subjectType,
        id: row.subjectId,
        includeSubteams: row.includeSubteams,
      } as PermissionResource["attributes"]["subject"],
      status: row.revokedAt === null ? "active" : "revoking",
      createdAt: row.createdAt.toISOString(),
    },
    relationships: {
      server: { data: { type: "servers", id: row.serverId } },
      tool: { data: row.toolId === null ? null : { type: "tools", id: row.toolId } },
    },
  };
}
