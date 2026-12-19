import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";

type IGrantEventData = IMcpGatewayEventData<"mcp-gateway.permission.granted">;

/** The data of `mcp-gateway.permission.granted` and `….revoked` (contracts' event catalogue). */
export function grantEventDataOf(row: IGrantRow): IGrantEventData {
  return {
    permissionId: row.id,
    serverId: row.serverId,
    objectType: row.toolId === null ? "server" : "tool",
    objectId: row.toolId ?? row.serverId,
    access: row.access as IGrantEventData["access"],
    subjectType: row.subjectType as IGrantEventData["subjectType"],
    subjectId: row.subjectId,
    includeSubteams: row.includeSubteams,
  };
}
