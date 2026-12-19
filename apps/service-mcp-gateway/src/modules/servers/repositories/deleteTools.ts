import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * Deletes tools of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param toolIds - The IDs of the tools; an empty list sends no statement.
 */
export async function deleteTools(
  transaction: ITenantTransaction,
  toolIds: readonly string[],
): Promise<void> {
  if (toolIds.length === 0) return;
  await transaction.database
    .delete(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), inArray(serversTool.id, [...toolIds])));
}
