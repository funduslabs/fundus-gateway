import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";

/**
 * The data of `mcp_gateway.kill_switch_triggered` and `…_released` (the
 * contracts' event catalogue): the kill switch, its scope and the stopped
 * item's ids. Never the reason, and never the stopped person, who is read
 * through the kill-switch API (ADR 0003 §2.3).
 */
export function killSwitchEventDataOf(row: KillSwitchRow): Record<string, unknown> {
  return {
    killSwitchId: row.id,
    scope: row.scope,
    ...(row.serverId === null ? {} : { serverId: row.serverId }),
    ...(row.toolId === null ? {} : { toolId: row.toolId }),
  };
}
