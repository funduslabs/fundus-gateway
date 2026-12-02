import { sql, type SQL } from "drizzle-orm";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** The sort expressions of re-identifications; timestamps in milliseconds, the precision of cursors. */
export const reidentificationSortColumns: Readonly<Record<string, SQL>> = {
  createdAt: sql`date_trunc('milliseconds', ${reidentificationsRequest.createdAt})`,
  id: sql`${reidentificationsRequest.id}`,
};
