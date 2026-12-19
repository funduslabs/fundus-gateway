import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";

/** The cursor value of a kill switch for a sort field of `listKillSwitches`. */
export function killSwitchSortValueOf(row: IKillSwitchRow, field: string): string {
  return field === "triggeredAt" ? row.triggeredAt.toISOString() : row.id;
}
