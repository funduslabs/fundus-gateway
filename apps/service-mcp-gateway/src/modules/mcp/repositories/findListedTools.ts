import { and, asc, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck, serversServer, serversTool } from "../../servers/index.ts";
import { virtualServersTool } from "../../virtual_servers/index.ts";
import type { ListedToolRow } from "../interfaces/ListedToolRow.ts";

/**
 * The tools of a virtual server of the transaction's tenant that
 * `tools/list` may list, by exposed name: selected, still stored with the
 * server they were selected from, `approved` with their pinned
 * definition, of an `approved` server (ADR 0012 §4, ADR 0013 §2). Each
 * says whether its server is serving: its last successful definition
 * check is at most `staleAfterMs` old (ADR 0002 §4.4).
 */
export async function findListedTools(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly staleAfterMs: number },
): Promise<ListedToolRow[]> {
  return transaction.database
    .select({
      exposedName: virtualServersTool.exposedName,
      // `approved` holds only while the listed definition is the pinned one (`servers_tool_approved_pinned`).
      definition: sql<Record<string, unknown>>`${serversTool.approvedDefinition}`,
      serverId: serversServer.id,
      serverPrefix: serversServer.prefix,
      serverName: serversServer.name,
      serving: sql<boolean>`coalesce(${serversDefinitionCheck.checkedAt} >= now() - make_interval(secs => ${input.staleAfterMs / 1000}), false)`,
    })
    .from(virtualServersTool)
    .innerJoin(
      serversTool,
      and(
        eq(serversTool.tenantId, virtualServersTool.tenantId),
        eq(serversTool.id, virtualServersTool.toolId),
        eq(serversTool.serverId, virtualServersTool.serverId),
      ),
    )
    .innerJoin(
      serversServer,
      and(eq(serversServer.tenantId, serversTool.tenantId), eq(serversServer.id, serversTool.serverId)),
    )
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
        eq(virtualServersTool.virtualServerId, input.virtualServerId),
        eq(serversServer.status, "approved"),
        eq(serversTool.status, "approved"),
      ),
    )
    .orderBy(asc(virtualServersTool.exposedName));
}
