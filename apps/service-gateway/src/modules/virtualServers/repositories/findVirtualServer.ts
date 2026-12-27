import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/**
 * Finds a virtual server of the transaction's tenant. With `shouldLock`, the row
 * stays locked until the transaction ends, so a change compares and writes
 * the same version.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The virtual server's ID and whether to lock its row.
 * @returns The virtual server's row, or undefined if the tenant has no such virtual server.
 */
export async function findVirtualServer(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly shouldLock?: boolean },
): Promise<IVirtualServerRow | undefined> {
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
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
