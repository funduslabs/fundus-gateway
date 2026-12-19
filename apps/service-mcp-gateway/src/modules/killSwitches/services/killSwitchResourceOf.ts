import type { IKillSwitchResource } from "../interfaces/IKillSwitchResource.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";
import { killSwitchPrincipalTypeSchema } from "../schemas/killSwitchPrincipalTypeSchema.ts";
import { killSwitchScopeSchema } from "../schemas/killSwitchScopeSchema.ts";

/**
 * Turns a kill switch row into its `kill-switches` resource: what it stops, who stopped and released it, when and why.
 *
 * @param row - The kill switch.
 * @returns The resource, with its status derived from the release columns.
 */
export function killSwitchResourceOf(row: IKillSwitchRow): IKillSwitchResource {
  return {
    type: "kill-switches",
    id: row.id,
    attributes: {
      scope: killSwitchScopeSchema.parse(row.scope),
      person:
        row.personType === null || row.personId === null
          ? null
          : { type: killSwitchPrincipalTypeSchema.parse(row.personType), id: row.personId },
      reason: row.reason,
      status: killSwitchStatusOf(row),
      triggeredAt: row.triggeredAt.toISOString(),
      triggeredBy: { type: killSwitchPrincipalTypeSchema.parse(row.triggeredByType), id: row.triggeredById },
      releaseReason: row.releaseReason,
      releasedAt: row.releasedAt?.toISOString() ?? null,
      releasedBy:
        row.releasedByType === null || row.releasedById === null
          ? null
          : { type: killSwitchPrincipalTypeSchema.parse(row.releasedByType), id: row.releasedById },
    },
    relationships: {
      server: { data: row.serverId === null ? null : { type: "servers", id: row.serverId } },
      tool: { data: row.toolId === null ? null : { type: "tools", id: row.toolId } },
    },
  };
}
