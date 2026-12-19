import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { GrantRow } from "../../../interfaces/GrantRow.ts";

type GrantEventData = IMcpGatewayEventData<"mcp-gateway.permission.granted">;

/** The data of `mcp-gateway.permission.granted` and `….revoked` (contracts' event catalogue). */
export function grantEventDataOf(row: GrantRow): GrantEventData {
  return {
    permissionId: row.id,
    serverId: row.serverId,
    objectType: row.toolId === null ? "server" : "tool",
    objectId: row.toolId ?? row.serverId,
    access: row.access as GrantEventData["access"],
    subjectType: row.subjectType as GrantEventData["subjectType"],
    subjectId: row.subjectId,
    includeSubteams: row.includeSubteams,
  };
}
