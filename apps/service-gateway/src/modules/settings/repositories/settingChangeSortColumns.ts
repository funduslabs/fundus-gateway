import { sql, type SQL } from "drizzle-orm";
import { settingsChange } from "../../../tables/settingsChange.ts";

/** The sort expressions of changed settings; timestamps in milliseconds, the precision of cursors. */
export const settingChangeSortColumns: Readonly<Record<string, SQL>> = {
  changedAt: sql`date_trunc('milliseconds', ${settingsChange.changedAt})`,
  id: sql`${settingsChange.id}`,
};
