import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";
import type { IListedToolRow } from "../interfaces/IListedToolRow.ts";

/**
 * The tools of a virtual server of the transaction's tenant that
 * `tools/list` may list, all of them or those among `toolIds`, with their
 * pinned definitions only when `shouldReadDefinitions` is set:
 * selected, still stored with the server they were selected from,
 * `approved` with their pinned definition, of an `approved` server. Whether a kill switch stopped one is not read
 * here: `tools/list` evaluates each in SpiceDB, whose exclusion decides.
 * Each says how long its server's last successful
 * definition check still vouches for it, at most `staleAfterMs` after the
 * check.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The virtual server's ID, the staleness limit in milliseconds, the tool IDs to restrict to (all when
 *   undefined) and whether to read the pinned definitions.
 * @returns The listed tool rows, each with `servingForMs`; empty for an empty `toolIds`.
 */
export async function findListedTools(
  transaction: ITenantTransaction,
  input: {
    readonly virtualServerId: string;
    readonly staleAfterMs: number;
    readonly toolIds?: readonly string[];
    readonly shouldReadDefinitions?: boolean;
  },
): Promise<IListedToolRow[]> {
  if (input.toolIds?.length === 0) return [];
  const rows = await transaction.database
    .select({
      toolId: serversTool.id,
      exposedName: virtualServersTool.exposedName,
      definition:
        input.shouldReadDefinitions === true
          ? serversTool.approvedDefinition
          : sql<Record<string, unknown> | null>`null`,
      definitionBytes: sql<number>`octet_length(${serversTool.approvedDefinition}::text)::integer`,
      serverId: serversServer.id,
      serverPrefix: serversServer.prefix,
      serverName: serversServer.name,
      isServerObserved: serversServer.isObserved,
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
