import { ilike, sql, type SQL } from "drizzle-orm";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";
import type { ICatalogSearch } from "../interfaces/ICatalogSearch.ts";
import { shownDefinition } from "./shownDefinition.ts";

/**
 * Whether a selected tool matches the search: its exposed name, upstream
 * name, title or description as approved, or the description
 * its server's template gives it.
 *
 * @param search - The `ilike` pattern and the template tools whose template description matches.
 * @returns A parenthesised SQL condition over the joined tool, server and virtual server tool rows.
 */
export function catalogToolMatches(search: ICatalogSearch): SQL {
  const { pattern } = search;
  // `(… or …)`, as `or` builds it; `or` itself is typed as possibly undefined.
  const conditions = [
    ilike(virtualServersTool.exposedName, pattern),
    ilike(serversTool.name, pattern),
    sql`coalesce(${shownDefinition}->>'title', '') ilike ${pattern}`,
    sql`coalesce(${shownDefinition}->'annotations'->>'title', '') ilike ${pattern}`,
    sql`coalesce(${shownDefinition}->>'description', '') ilike ${pattern}`,
    sql`(${serversServer.templateId} || chr(10) || ${serversTool.name}) = any(${sql.param([...search.templateTools])}::text[])`,
  ];
  return sql`(${sql.join(conditions, sql` or `)})`;
}
