import type { IKillSwitchRow } from "../interfaces/IKillSwitchRow.ts";
import type { KILL_SWITCH_STATUSES } from "../constants/KILL_SWITCH_STATUSES.ts";

/**
 * Where a kill switch stands: `active` until its release, `releasing` until SpiceDB confirmed it, then `released`.
 *
 * @param row - The stored kill switch with its release and the time SpiceDB applied it.
 * @returns The status.
 */
export function killSwitchStatusOf(row: IKillSwitchRow): (typeof KILL_SWITCH_STATUSES)[number] {
  if (row.releasedAt === null) return "active";
  return row.releaseAppliedAt === null ? "releasing" : "released";
}
