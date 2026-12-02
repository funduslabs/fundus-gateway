import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck, serversServer, serversTool } from "../../servers/index.ts";
import { virtualServersTool } from "../../virtual_servers/index.ts";
import type { ListedToolRow } from "../interfaces/ListedToolRow.ts";

/**
 * The tools of a virtual server of the transaction's tenant that
 * `tools/list` may list, without their definitions:
 * selected, still stored with the server they were selected from,
 * `approved` with their pinned definition, of an `approved` server (ADR
 * 0012 §4, ADR 0013 §2). Each says how long its server's last successful
 * definition check still vouches for it, at most `staleAfterMs` after the
 * check (ADR 0002 §4.4).
 */
export async function findListedTools(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly staleAfterMs: number },
): Promise<ListedToolRow[]> {
  return transaction.database
    .select({
      toolId: serversTool.id,
      exposedName: virtualServersTool.exposedName,
      definitionBytes: sql<number>`octet_length(${serversTool.approvedDefinition}::text)::integer`,
      serverId: serversServer.id,
      serverPrefix: serversServer.prefix,
      serverName: serversServer.name,
      servingForMs: sql<number>`greatest(coalesce(floor(extract(epoch from (${serversDefinitionCheck.checkedAt} + make_interval(secs => ${input.staleAfterMs / 1000}) - now())) * 1000), 0), 0)::integer`,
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
    );
}
