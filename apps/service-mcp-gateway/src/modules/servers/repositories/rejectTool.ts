import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * Marks a tool of the transaction's tenant `rejected`: its listed definition was refused.
 *
 * @param transaction - The tenant transaction to write in.
 * @param toolId - The ID of the tool; an unknown one changes nothing.
 */
export async function rejectTool(transaction: ITenantTransaction, toolId: string): Promise<void> {
  await transaction.database
    .update(serversTool)
    .set({ status: "rejected", updatedAt: sql`now()` })
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)));
}
