import type { ISettingChangeResource } from "../interfaces/ISettingChangeResource.ts";
import type { ISettingChangeRow } from "../interfaces/ISettingChangeRow.ts";

/**
 * Turns the record of a changed setting into its `setting-changes` resource.
 *
 * @param row - The stored change.
 * @returns The resource, which names who changed the setting by type and ID.
 */
export function settingChangeResourceOf(row: ISettingChangeRow): ISettingChangeResource {
  return {
    type: "setting-changes",
    id: row.id,
    attributes: {
      setting: row.setting,
      previousValue: row.previousValue,
      newValue: row.newValue,
      changedBy: {
        type: row.changedByType === "service_account" ? "service_account" : "user",
        id: row.changedById,
      },
      changedAt: row.changedAt.toISOString(),
    },
  };
}
