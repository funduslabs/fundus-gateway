import type { IKillSwitchRow } from "../interfaces/IKillSwitchRow.ts";
import type { KILL_SWITCH_STATUSES } from "../constants/KILL_SWITCH_STATUSES.ts";

/** Where a kill switch stands: `active` until its release, `releasing` until SpiceDB confirmed it, then `released`. */
export function killSwitchStatusOf(row: IKillSwitchRow): (typeof KILL_SWITCH_STATUSES)[number] {
  if (row.releasedAt === null) return "active";
  return row.releaseAppliedAt === null ? "releasing" : "released";
}
