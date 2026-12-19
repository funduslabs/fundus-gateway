import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";

/**
 * The resource of a kill switch in the schema fragment: the
 * server, the tool, or for a person the tenant's gateway.
 */
export function blockedResourceOf(row: KillSwitchRow): { readonly type: string; readonly id: string } {
  if (row.toolId !== null) return { type: schemaTypes.tool, id: row.toolId };
  if (row.serverId !== null) return { type: schemaTypes.server, id: row.serverId };
  return { type: schemaTypes.gateway, id: row.tenantId };
}
