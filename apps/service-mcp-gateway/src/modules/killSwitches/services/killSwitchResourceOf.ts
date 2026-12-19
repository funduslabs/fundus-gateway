import type { IKillSwitchResource } from "../interfaces/IKillSwitchResource.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";

type IPrincipal = NonNullable<IKillSwitchResource["attributes"]["releasedBy"]>;

/** Turns a kill switch row into its `kill-switches` resource: what it stops, who stopped and released it, when and why. */
export function killSwitchResourceOf(row: IKillSwitchRow): IKillSwitchResource {
  return {
    type: "kill-switches",
    id: row.id,
    attributes: {
      scope: row.scope as IKillSwitchResource["attributes"]["scope"],
      person:
        row.personType === null || row.personId === null
          ? null
          : { type: row.personType as IPrincipal["type"], id: row.personId },
      reason: row.reason,
      status: killSwitchStatusOf(row),
      triggeredAt: row.triggeredAt.toISOString(),
      triggeredBy: { type: row.triggeredByType as IPrincipal["type"], id: row.triggeredById },
      releaseReason: row.releaseReason,
      releasedAt: row.releasedAt?.toISOString() ?? null,
      releasedBy:
        row.releasedByType === null || row.releasedById === null
          ? null
          : { type: row.releasedByType as IPrincipal["type"], id: row.releasedById },
    },
    relationships: {
      server: { data: row.serverId === null ? null : { type: "servers", id: row.serverId } },
      tool: { data: row.toolId === null ? null : { type: "tools", id: row.toolId } },
    },
  };
}
