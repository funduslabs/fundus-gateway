import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { grantAccessSchema } from "../schemas/grantAccessSchema.ts";
import { permissionSubjectOf } from "./permissionSubjectOf.ts";

/**
 * The data of `mcp-gateway.permission.granted` and `….revoked` (contracts' event catalogue).
 *
 * @param row - The grant the event is about.
 * @returns The event's data, whose object is the tool if the grant has one, otherwise the server.
 */
export function grantEventDataOf(row: IGrantRow): IMcpGatewayEventData<"mcp-gateway.permission.granted"> {
  return {
    permissionId: row.id,
    serverId: row.serverId,
    objectType: row.toolId === null ? "server" : "tool",
    objectId: row.toolId ?? row.serverId,
    access: grantAccessSchema.parse(row.access),
    subjectType: permissionSubjectOf(row).type,
    subjectId: row.subjectId,
    shouldIncludeSubteams: row.includeSubteams,
  };
}
