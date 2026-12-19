import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { stoppedCondition } from "../../killSwitches/repositories/stoppedCondition.ts";
import { serversDefinitionCheck } from "../../servers/tables/serversDefinitionCheck.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";
import type { CatalogToolRow } from "../interfaces/CatalogToolRow.ts";
import { catalogToolCondition } from "./catalogToolCondition.ts";
import { catalogToolJoin } from "./catalogToolJoin.ts";
import { catalogToolMatches } from "./catalogToolMatches.ts";
import { shownDefinition } from "./shownDefinition.ts";

/**
 * The catalog tools of virtual servers of the transaction's tenant, by
 * exposed name, each with the parts of its approved definition the catalog
 * shows (not its schemas), its server's name, credential mode and template,
 * whether its server is serving and whether it matches `search`. A server
 * serves while its last successful definition check is at most
 * `staleAfterMs` old.
 */
export async function findCatalogTools(
  transaction: TenantTransaction,
  input: {
    readonly virtualServerIds: readonly string[];
    readonly search: CatalogSearch | undefined;
    readonly staleAfterMs: number;
  },
): Promise<CatalogToolRow[]> {
  if (input.virtualServerIds.length === 0) return [];
  return transaction.database
    .select({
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
      serverObserved: serversServer.observed,
      // Only to tell a refusal SpiceDB made as a stop (`toolAccessOf`), never to decide one.
      stopped: stoppedCondition({
        tenantId: serversTool.tenantId,
        serverId: serversTool.serverId,
        toolId: serversTool.id,
      }),
      serving: sql<boolean>`coalesce(${serversDefinitionCheck.checkedAt} >= now() - make_interval(secs => ${input.staleAfterMs / 1000}), false)`,
      matches:
        input.search === undefined ? sql<boolean>`true` : sql<boolean>`${catalogToolMatches(input.search)}`,
    })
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
