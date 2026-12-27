import { sql, type SQL } from "drizzle-orm";
import { serversServer } from "../../../tables/serversServer.ts";

/** The sort expressions of servers; timestamps in milliseconds, the precision of cursors. */
export const serverSortColumns: Readonly<Record<string, SQL>> = {
  createdAt: sql`date_trunc('milliseconds', ${serversServer.createdAt})`,
  name: sql`${serversServer.name}`,
  id: sql`${serversServer.id}`,
};
