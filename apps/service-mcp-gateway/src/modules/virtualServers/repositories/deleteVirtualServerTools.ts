import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";

/** Takes tools out of a virtual server of the transaction's tenant. */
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
