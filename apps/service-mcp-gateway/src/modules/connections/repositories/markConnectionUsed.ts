import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { lastUseResolutionMs } from "../constants/lastUseResolutionMs.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/** Records that the gateway used a connection of the transaction's tenant now, at most once per `lastUseResolutionMs`. */
export async function markConnectionUsed(transaction: TenantTransaction, id: string): Promise<void> {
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
            sql`now() - ${lastUseResolutionMs} * interval '1 millisecond'`,
          ),
        ),
      ),
    );
}
