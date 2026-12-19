import { sql, type SQL } from "drizzle-orm";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";

/** The sort expressions of connections; timestamps in milliseconds, the precision of cursors. */
export const connectionSortColumns: Readonly<Record<string, SQL>> = {
  connectedAt: sql`date_trunc('milliseconds', ${connectionsConnection.createdAt})`,
  id: sql`${connectionsConnection.id}`,
};
