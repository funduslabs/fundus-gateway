import { and, eq, not, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { stoppedCondition } from "../../kill_switches/index.ts";
import { serversDefinitionCheck, serversServer, serversTool } from "../../servers/index.ts";
import { virtualServersTool } from "../../virtual_servers/index.ts";
import type { ListedToolRow } from "../interfaces/ListedToolRow.ts";

/**
 * The tools of a virtual server of the transaction's tenant that
 * `tools/list` may list, all of them or those among `toolIds`, with their
 * pinned definitions only when `definitions` is set:
 * selected, still stored with the server they were selected from,
 * `approved` with their pinned definition, of an `approved` server (ADR
 * 0012 §4, ADR 0013 §2), neither stopped by a kill switch (ADR 0023). Each says how long its server's last successful
 * definition check still vouches for it, at most `staleAfterMs` after the
 * check (ADR 0002 §4.4).
 */
export async function findListedTools(
  transaction: TenantTransaction,
  input: {
    readonly virtualServerId: string;
    readonly staleAfterMs: number;
    readonly toolIds?: readonly string[];
    readonly definitions?: boolean;
  },
): Promise<ListedToolRow[]> {
  if (input.toolIds?.length === 0) return [];
  const rows = await transaction.database
    .select({
      toolId: serversTool.id,
      exposedName: virtualServersTool.exposedName,
      definition:
        input.definitions === true
          ? serversTool.approvedDefinition
          : sql<Record<string, unknown> | null>`null`,
      definitionBytes: sql<number>`octet_length(${serversTool.approvedDefinition}::text)::integer`,
      serverId: serversServer.id,
      serverPrefix: serversServer.prefix,
      serverName: serversServer.name,
      serverObserved: serversServer.observed,
      // Seconds as a float: milliseconds of a long check interval overflow an integer.
      servingForSeconds: sql<number>`greatest(coalesce(extract(epoch from (${serversDefinitionCheck.checkedAt} + make_interval(secs => ${input.staleAfterMs / 1000}) - clock_timestamp())), 0), 0)::float8`,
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
        not(
          stoppedCondition({
            tenantId: serversTool.tenantId,
            serverId: serversTool.serverId,
            toolId: serversTool.id,
          }),
        ),
        input.toolIds === undefined
          ? undefined
          : sql`${serversTool.id} = any(${sql.param([...input.toolIds])}::text[])`,
      ),
    );
  return rows.map(({ servingForSeconds, ...row }) => ({
    ...row,
    servingForMs: Math.floor(servingForSeconds * 1000),
  }));
}
