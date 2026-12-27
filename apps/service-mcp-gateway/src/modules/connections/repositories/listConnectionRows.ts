import type { IListRowsRequest } from "@fundusstack/server-sdk/http";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { REFRESH_AHEAD_MS } from "../../../constants/REFRESH_AHEAD_MS.ts";
import type { IConnectionListRow } from "../interfaces/IConnectionListRow.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";
import { connectionSortColumns } from "./connectionSortColumns.ts";
import { currentTargetCondition } from "../../../repositories/currentTargetCondition.ts";

/**
 * Reads a person's connections of the transaction's tenant, of the servers
 * in `serverIds` (all when empty), in the sort order, starting after the
 * cursor (keyset pagination); with `connectionId`, only that one. A connection is usable while it was made for
 * the server's URL and current target, and its access token can be renewed
 * or does not expire within `refreshAheadMs`, as a call decides.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The sort, cursor and limit, the person's ID, the server IDs to filter by and a connection ID, if any.
 * @returns At most `limit` connections, each with its server's name and whether it is usable.
 */
export async function listConnectionRows(
  transaction: ITenantTransaction,
  input: IListRowsRequest & {
    readonly principalId: string;
    readonly serverIds: readonly string[];
    readonly connectionId?: string;
  },
): Promise<IConnectionListRow[]> {
  const { after, orderBy } = sortConditionsOf(input, connectionSortColumns, ["connectedAt"]);
  const connection = connectionsConnection;
  return transaction.database
    .select({
      id: connection.id,
      serverId: connection.serverId,
      serverName: serversServer.name,
      createdAt: connection.createdAt,
      lastUsedAt: connection.lastUsedAt,
      scopes: connection.scopes,
      isUsable: sql<boolean>`(${connectionsTarget.serverId} is not null
        and ${serversServer.url} = ${connection.serverUrl}
        and (${connection.refreshToken} is not null or ${connection.expiresAt} is null or ${connection.expiresAt} > now() + ${REFRESH_AHEAD_MS} * interval '1 millisecond'))`,
    })
    .from(connection)
    .innerJoin(
      serversServer,
      and(eq(serversServer.tenantId, connection.tenantId), eq(serversServer.id, connection.serverId)),
    )
    .leftJoin(connectionsTarget, currentTargetCondition)
    .where(
      and(
        eq(connection.tenantId, transaction.tenantId),
        eq(connection.principalId, input.principalId),
        input.serverIds.length > 0 ? inArray(connection.serverId, [...input.serverIds]) : undefined,
        input.connectionId === undefined ? undefined : eq(connection.id, input.connectionId),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
