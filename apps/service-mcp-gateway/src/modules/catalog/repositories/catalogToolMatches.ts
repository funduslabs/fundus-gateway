import { ilike, or, sql, type SQL } from "drizzle-orm";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";
import { shownDefinition } from "./shownDefinition.ts";

/**
 * Whether a selected tool matches the search: its exposed name, upstream
 * name, title or description as approved, or the description
 * its server's template gives it.
 */
export function catalogToolMatches(search: CatalogSearch): SQL {
  const { pattern } = search;
  return or(
    ilike(virtualServersTool.exposedName, pattern),
    ilike(serversTool.name, pattern),
    sql`coalesce(${shownDefinition}->>'title', '') ilike ${pattern}`,
    sql`coalesce(${shownDefinition}->'annotations'->>'title', '') ilike ${pattern}`,
    sql`coalesce(${shownDefinition}->>'description', '') ilike ${pattern}`,
    sql`(${serversServer.templateId} || chr(10) || ${serversTool.name}) = any(${sql.param([...search.templateTools])}::text[])`,
  ) as SQL;
}
