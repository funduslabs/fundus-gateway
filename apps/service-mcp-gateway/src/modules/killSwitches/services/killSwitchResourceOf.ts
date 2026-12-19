import type { KillSwitchResource } from "../interfaces/KillSwitchResource.ts";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";

type Principal = NonNullable<KillSwitchResource["attributes"]["releasedBy"]>;

/** Turns a kill switch row into its `kill-switches` resource: what it stops, who stopped and released it, when and why. */
export function killSwitchResourceOf(row: KillSwitchRow): KillSwitchResource {
  return {
    type: "kill-switches",
    id: row.id,
    attributes: {
      scope: row.scope as KillSwitchResource["attributes"]["scope"],
      person:
        row.personType === null || row.personId === null
          ? null
          : { type: row.personType as Principal["type"], id: row.personId },
      reason: row.reason,
      status: killSwitchStatusOf(row),
      triggeredAt: row.triggeredAt.toISOString(),
      triggeredBy: { type: row.triggeredByType as Principal["type"], id: row.triggeredById },
      releaseReason: row.releaseReason,
      releasedAt: row.releasedAt?.toISOString() ?? null,
      releasedBy:
        row.releasedByType === null || row.releasedById === null
          ? null
          : { type: row.releasedByType as Principal["type"], id: row.releasedById },
    },
    relationships: {
      server: { data: row.serverId === null ? null : { type: "servers", id: row.serverId } },
      tool: { data: row.toolId === null ? null : { type: "tools", id: row.toolId } },
    },
  };
}
