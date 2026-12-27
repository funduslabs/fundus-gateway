import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";

/**
 * The resource of a kill switch in the schema fragment: the
 * server, the tool, or for a person the tenant's gateway.
 *
 * @param row - The kill switch.
 * @returns The schema object type and ID: the tool's, else the server's, else the gateway with the tenant's ID.
 */
export function blockedResourceOf(row: IKillSwitchRow): { readonly type: string; readonly id: string } {
  if (row.toolId !== null) return { type: SCHEMA_TYPES.tool, id: row.toolId };
  if (row.serverId !== null) return { type: SCHEMA_TYPES.server, id: row.serverId };
  return { type: SCHEMA_TYPES.gateway, id: row.tenantId };
}
