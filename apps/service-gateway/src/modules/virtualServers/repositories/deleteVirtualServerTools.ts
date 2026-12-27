import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";

/**
 * Takes tools out of a virtual server of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param input - The virtual server's ID and the IDs of the tools to take out; none deletes nothing.
 */
export async function deleteVirtualServerTools(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly toolIds: readonly string[] },
): Promise<void> {
  if (input.toolIds.length === 0) return;
  await transaction.database
    .delete(virtualServersTool)
    .where(
      and(
        eq(virtualServersTool.tenantId, transaction.tenantId),
        eq(virtualServersTool.virtualServerId, input.virtualServerId),
        inArray(virtualServersTool.toolId, [...input.toolIds]),
      ),
    );
}
