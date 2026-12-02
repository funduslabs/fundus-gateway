import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Finds a server of the transaction's tenant. With `lock`, the row stays
 * locked until the transaction ends, so a change compares and writes the
 * same version.
 */
export async function findServer(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly lock?: boolean },
): Promise<ServerRow | undefined> {
  const query = transaction.database
    .select()
    .from(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.serverId)))
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
