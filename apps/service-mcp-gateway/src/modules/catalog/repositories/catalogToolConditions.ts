import { and, eq, exists, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersServer } from "../../virtualServers/tables/virtualServersServer.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";
import { catalogToolStatuses } from "../catalogConstants.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";

/**
 * The join of a selected tool to its stored tool and server: the tool is
 * still stored with the server it was selected from, of the same tenant.
 */
export const catalogToolJoin = {
  tool: and(
    eq(serversTool.tenantId, virtualServersTool.tenantId),
    eq(serversTool.id, virtualServersTool.toolId),
    eq(serversTool.serverId, virtualServersTool.serverId),
  ),
  server: and(eq(serversServer.tenantId, serversTool.tenantId), eq(serversServer.id, serversTool.serverId)),
};

/**
 * Which selected tools are in the catalog: only approved
 * tools, or tools whose changed definition awaits approval, of an
 * `approved` server; a blocked, rejected or removed server shows nothing.
 * Whether a kill switch stopped a tool or its server is not read here:
 * SpiceDB's `tool#available` decides, and the catalog hides what it denies
 * (`toolAccessOf`).
 */
export const catalogToolCondition: SQL = and(
  eq(serversServer.status, "approved"),
  inArray(serversTool.status, [...catalogToolStatuses]),
) as SQL;

/**
 * The definition the catalog shows: the approved one, which a changed
 * definition awaiting approval does not replace.
 */
export const shownDefinition: SQL = sql`coalesce(${serversTool.approvedDefinition}, ${serversTool.definition})`;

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

/** Whether the virtual server of the outer query has a catalog tool that meets `condition`. */
export function hasCatalogTool(transaction: TenantTransaction, condition?: SQL): SQL {
  return exists(
    transaction.database
      .select({ one: sql`1` })
      .from(virtualServersTool)
      .innerJoin(serversTool, catalogToolJoin.tool)
      .innerJoin(serversServer, catalogToolJoin.server)
      .where(
        and(
          eq(virtualServersTool.tenantId, virtualServersServer.tenantId),
          eq(virtualServersTool.virtualServerId, virtualServersServer.id),
          catalogToolCondition,
          condition,
        ),
      ),
  );
}
