import { sql, type SQL } from "drizzle-orm";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/** The sort expressions of virtual servers; timestamps in milliseconds, the precision of cursors. */
export const virtualServerSortColumns: Readonly<Record<string, SQL>> = {
  createdAt: sql`date_trunc('milliseconds', ${virtualServersServer.createdAt})`,
  name: sql`${virtualServersServer.name}`,
  id: sql`${virtualServersServer.id}`,
};
