import type { ISettingChangeRow } from "../interfaces/ISettingChangeRow.ts";

/**
 * The cursor value of a changed setting for a sort field of `listSettingChanges`.
 *
 * @param row - The change to take the value from.
 * @param field - The sort field; `changedAt`, otherwise the ID is used.
 * @returns The time of the change as an ISO timestamp for `changedAt`, otherwise its ID.
 */
export function settingChangeSortValueOf(row: ISettingChangeRow, field: string): string {
  return field === "changedAt" ? row.changedAt.toISOString() : row.id;
}
