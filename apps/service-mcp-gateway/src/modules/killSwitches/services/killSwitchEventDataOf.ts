import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchScopeSchema } from "../schemas/killSwitchScopeSchema.ts";

/**
 * The data of `mcp-gateway.kill_switch.triggered` and `….released` (the
 * contracts' event catalogue): the kill switch, its scope and the stopped
 * item's ids. Never the reason, and never the stopped person, who is read
 * through the kill-switch API.
 *
 * @param row - The kill switch.
 * @returns The event data: the kill switch's ID, its scope and, where set, the server's and the tool's IDs.
 */
export function killSwitchEventDataOf(
  row: IKillSwitchRow,
): IMcpGatewayEventData<"mcp-gateway.kill_switch.triggered"> {
  return {
    killSwitchId: row.id,
    scope: killSwitchScopeSchema.parse(row.scope),
    ...(row.serverId === null ? {} : { serverId: row.serverId }),
    ...(row.toolId === null ? {} : { toolId: row.toolId }),
  };
}
