import { and, eq, inArray, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * Pins the listed definition of tools of the transaction's tenant: it becomes the approved definition with its hash, and the tools
 * are `approved`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param toolIds - The IDs of the tools to pin; an empty list sends no statement.
 */
export async function pinTools(transaction: ITenantTransaction, toolIds: readonly string[]): Promise<void> {
  if (toolIds.length === 0) return;
  await transaction.database
    .update(serversTool)
    .set({
      status: "approved",
      approvedDefinition: sql`${serversTool.definition}`,
      approvedDefinitionHash: sql`${serversTool.definitionHash}`,
      approvedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(serversTool.tenantId, transaction.tenantId), inArray(serversTool.id, [...toolIds])));
}
