import { sql, type SQL } from "drizzle-orm";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/** The sort expressions of kill switches; timestamps in milliseconds, the precision of cursors. */
export const killSwitchSortColumns: Readonly<Record<string, SQL>> = {
  triggeredAt: sql`date_trunc('milliseconds', ${killSwitchesSwitch.triggeredAt})`,
  id: sql`${killSwitchesSwitch.id}`,
};
