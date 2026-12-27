import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";

/**
 * The cursor value of a kill switch for a sort field of `listKillSwitches`.
 *
 * @param row - The kill switch to take the value from.
 * @param field - The sort field; `triggeredAt`, otherwise the ID is used.
 * @returns The trigger time as an ISO timestamp for `triggeredAt`, otherwise the kill switch's ID.
 */
export function killSwitchSortValueOf(row: IKillSwitchRow, field: string): string {
  return field === "triggeredAt" ? row.triggeredAt.toISOString() : row.id;
}
