import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Deletes tools of the transaction's tenant. */
export async function deleteTools(transaction: TenantTransaction, toolIds: readonly string[]): Promise<void> {
  if (toolIds.length === 0) return;
  await transaction.database
    .delete(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), inArray(serversTool.id, [...toolIds])));
}
