import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { stoppedCondition } from "../../../repositories/stoppedCondition.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";
import type { ICatalogSearch } from "../interfaces/ICatalogSearch.ts";
import type { ICatalogToolRow } from "../interfaces/ICatalogToolRow.ts";
import { catalogToolCondition } from "./catalogToolCondition.ts";
import { catalogToolJoin } from "./catalogToolJoin.ts";
import { catalogToolMatches } from "./catalogToolMatches.ts";
import { shownDefinition } from "./shownDefinition.ts";

/**
 * The columns of a catalog tool row: the shown parts of the approved
 * definition, the server's facts, whether it serves and whether the tool matches the search.
 *
 * @param input - The search (undefined matches all) and the staleness limit in milliseconds.
 * @returns The columns to select.
 */
function columnsOf(input: { readonly search: ICatalogSearch | undefined; readonly staleAfterMs: number }) {
  return {
    virtualServerId: virtualServersTool.virtualServerId,
    toolId: virtualServersTool.toolId,
    name: serversTool.name,
    exposedName: virtualServersTool.exposedName,
    definition: sql<Record<string, unknown>>`jsonb_build_object(
      'title', ${shownDefinition}->'title',
      'description', ${shownDefinition}->'description',
      'annotations', jsonb_build_object('title', ${shownDefinition}->'annotations'->'title'))`,
    status: serversTool.status,
    serverId: serversServer.id,
    serverName: serversServer.name,
    serverDescription: serversServer.description,
    credentialMode: serversServer.credentialMode,
    templateId: serversServer.templateId,
    isServerObserved: serversServer.isObserved,
    // Only to tell a refusal SpiceDB made as a stop (`toolAccessOf`), never to decide one.
    isStopped: stoppedCondition({
      tenantId: serversTool.tenantId,
      serverId: serversTool.serverId,
      toolId: serversTool.id,
    }),
    isServing: sql<boolean>`coalesce(${serversDefinitionCheck.checkedAt} >= now() - make_interval(secs => ${input.staleAfterMs / 1000}), false)`,
    isMatching:
      input.search === undefined ? sql<boolean>`true` : sql<boolean>`${catalogToolMatches(input.search)}`,
  };
}

/**
 * The catalog tools of virtual servers of the transaction's tenant, by
 * exposed name, each with the parts of its approved definition the catalog
 * shows (not its schemas), its server's name, credential mode and template,
 * whether its server is serving and whether it matches `search`. A server
 * serves while its last successful definition check is at most
 * `staleAfterMs` old.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The virtual servers' IDs, the search (undefined matches all) and the staleness limit in milliseconds.
 * @returns The catalog tool rows ordered by exposed name; empty without virtual server IDs.
 */
export async function findCatalogTools(
  transaction: ITenantTransaction,
  input: {
    readonly virtualServerIds: readonly string[];
    readonly search: ICatalogSearch | undefined;
    readonly staleAfterMs: number;
  },
): Promise<ICatalogToolRow[]> {
  if (input.virtualServerIds.length === 0) return [];
  return transaction.database
    .select(columnsOf(input))
    .from(virtualServersTool)
    .innerJoin(serversTool, catalogToolJoin.tool)
    .innerJoin(serversServer, catalogToolJoin.server)
    .leftJoin(
      serversDefinitionCheck,
      and(
        eq(serversDefinitionCheck.tenantId, serversServer.tenantId),
        eq(serversDefinitionCheck.serverId, serversServer.id),
      ),
    )
    .where(
      and(
        eq(virtualServersTool.tenantId, transaction.tenantId),
        inArray(virtualServersTool.virtualServerId, [...input.virtualServerIds]),
        catalogToolCondition,
      ),
    )
    .orderBy(asc(virtualServersTool.exposedName));
}
