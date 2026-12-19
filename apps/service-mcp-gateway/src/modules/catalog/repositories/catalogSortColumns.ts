import { sql, type SQL } from "drizzle-orm";
import { virtualServersServer } from "../../virtualServers/tables/virtualServersServer.ts";

/** The sort expressions of the catalog's virtual servers. */
export const catalogSortColumns: Readonly<Record<string, SQL>> = {
  name: sql`${virtualServersServer.name}`,
  slug: sql`${virtualServersServer.slug}`,
  id: sql`${virtualServersServer.id}`,
};
