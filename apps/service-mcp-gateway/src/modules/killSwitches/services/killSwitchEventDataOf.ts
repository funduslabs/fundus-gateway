import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";

type IKillSwitchEventData = IMcpGatewayEventData<"mcp-gateway.kill_switch.triggered">;

/**
 * The data of `mcp-gateway.kill_switch.triggered` and `….released` (the
 * contracts' event catalogue): the kill switch, its scope and the stopped
 * item's ids. Never the reason, and never the stopped person, who is read
 * through the kill-switch API.
 */
export function killSwitchEventDataOf(row: IKillSwitchRow): IKillSwitchEventData {
  return {
    killSwitchId: row.id,
    scope: row.scope as IKillSwitchEventData["scope"],
    ...(row.serverId === null ? {} : { serverId: row.serverId }),
    ...(row.toolId === null ? {} : { toolId: row.toolId }),
  };
}
