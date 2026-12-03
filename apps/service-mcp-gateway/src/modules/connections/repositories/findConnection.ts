import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * A person's connection to a server of the transaction's tenant. With
 * `lock`, the row stays locked until the transaction ends, so refreshes of
 * one connection run one after the other.
 */
export async function findConnection(
  transaction: TenantTransaction,
  input: { readonly principalId: string; readonly serverId: string; readonly lock?: boolean },
): Promise<ConnectionRow | undefined> {
  const query = transaction.database
    .select()
    .from(connectionsConnection)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.principalId, input.principalId),
        eq(connectionsConnection.serverId, input.serverId),
      ),
    )
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
