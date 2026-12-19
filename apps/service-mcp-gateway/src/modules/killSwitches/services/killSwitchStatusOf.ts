import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";
import type { killSwitchStatuses } from "../constants/killSwitchStatuses.ts";

/** Where a kill switch stands: `active` until its release, `releasing` until SpiceDB confirmed it, then `released`. */
export function killSwitchStatusOf(row: KillSwitchRow): (typeof killSwitchStatuses)[number] {
  if (row.releasedAt === null) return "active";
  return row.releaseAppliedAt === null ? "releasing" : "released";
}
