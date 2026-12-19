import { sql, type SQL } from "drizzle-orm";
import { serversTool } from "../../servers/tables/serversTool.ts";

/**
 * The definition the catalog shows: the approved one, which a changed
 * definition awaiting approval does not replace.
 */
export const shownDefinition: SQL = sql`coalesce(${serversTool.approvedDefinition}, ${serversTool.definition})`;
