import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";

type KillSwitchEventData = IMcpGatewayEventData<"mcp-gateway.kill_switch.triggered">;

/**
 * The data of `mcp-gateway.kill_switch.triggered` and `….released` (the
 * contracts' event catalogue): the kill switch, its scope and the stopped
 * item's ids. Never the reason, and never the stopped person, who is read
 * through the kill-switch API.
 */
export function killSwitchEventDataOf(row: KillSwitchRow): KillSwitchEventData {
  return {
    killSwitchId: row.id,
    scope: row.scope as KillSwitchEventData["scope"],
    ...(row.serverId === null ? {} : { serverId: row.serverId }),
    ...(row.toolId === null ? {} : { toolId: row.toolId }),
  };
}
