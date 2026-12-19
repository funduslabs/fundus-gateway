import { sql, type SQL } from "drizzle-orm";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/** The sort expressions of grants; timestamps in milliseconds, the precision of cursors. */
export const grantSortColumns: Readonly<Record<string, SQL>> = {
  createdAt: sql`date_trunc('milliseconds', ${permissionsGrant.createdAt})`,
  id: sql`${permissionsGrant.id}`,
};
