import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * A connection of the transaction's tenant by its id, only when it is the
 * person's own. With `lock`, the row stays locked until the transaction
 * ends, so a revocation waits for a running renewal and the other way round.
 */
export async function findOwnConnection(
  transaction: TenantTransaction,
  input: { readonly connectionId: string; readonly principalId: string; readonly lock?: boolean },
): Promise<ConnectionRow | undefined> {
  const query = transaction.database
    .select()
    .from(connectionsConnection)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.id, input.connectionId),
        eq(connectionsConnection.principalId, input.principalId),
      ),
    )
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
