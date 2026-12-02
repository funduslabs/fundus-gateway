import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/**
 * Finds a virtual server of the transaction's tenant. With `lock`, the row
 * stays locked until the transaction ends, so a change compares and writes
 * the same version.
 */
export async function findVirtualServer(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly lock?: boolean },
): Promise<VirtualServerRow | undefined> {
  const query = transaction.database
    .select()
    .from(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        eq(virtualServersServer.id, input.virtualServerId),
      ),
    )
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
