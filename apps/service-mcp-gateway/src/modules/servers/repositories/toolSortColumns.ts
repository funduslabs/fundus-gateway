import { sql, type SQL } from "drizzle-orm";
import { serversTool } from "../../../tables/serversTool.ts";

/** The sort expressions of tools. */
export const toolSortColumns: Readonly<Record<string, SQL>> = {
  name: sql`${serversTool.name}`,
  id: sql`${serversTool.id}`,
};
