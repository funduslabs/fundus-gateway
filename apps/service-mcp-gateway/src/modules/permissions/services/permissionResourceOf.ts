import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { IPermissionResource } from "../interfaces/IPermissionResource.ts";
import { grantAccessSchema } from "../schemas/grantAccessSchema.ts";
import { permissionSubjectOf } from "./permissionSubjectOf.ts";

/**
 * Turns a grant row into its `permissions` resource; who granted it stays in the gateway and its events.
 *
 * @param row - The grant to show.
 * @returns The resource, `revoking` once the grant has a revocation time, related to its server and tool.
 */
export function permissionResourceOf(row: IGrantRow): IPermissionResource {
  return {
    type: "permissions",
    id: row.id,
    attributes: {
      access: grantAccessSchema.parse(row.access),
      subject: permissionSubjectOf(row),
      status: row.revokedAt === null ? "active" : "revoking",
      createdAt: row.createdAt.toISOString(),
    },
    relationships: {
      server: { data: { type: "servers", id: row.serverId } },
      tool: { data: row.toolId === null ? null : { type: "tools", id: row.toolId } },
    },
  };
}
