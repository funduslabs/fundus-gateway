import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";

/** The cursor value of a kill switch for a sort field of `listKillSwitches`. */
export function killSwitchSortValueOf(row: KillSwitchRow, field: string): string {
  return field === "triggeredAt" ? row.triggeredAt.toISOString() : row.id;
}
