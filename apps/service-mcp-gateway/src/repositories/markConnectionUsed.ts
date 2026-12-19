import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { LAST_USE_RESOLUTION_MS } from "../constants/LAST_USE_RESOLUTION_MS.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Records that the gateway used a connection of the transaction's tenant now, at most once per `lastUseResolutionMs`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param id - The connection's ID.
 */
export async function markConnectionUsed(transaction: ITenantTransaction, id: string): Promise<void> {
  await transaction.database
    .update(connectionsConnection)
    .set({ lastUsedAt: sql`now()` })
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.id, id),
        or(
          isNull(connectionsConnection.lastUsedAt),
          lt(
            connectionsConnection.lastUsedAt,
            sql`now() - ${LAST_USE_RESOLUTION_MS} * interval '1 millisecond'`,
          ),
        ),
      ),
    );
}
