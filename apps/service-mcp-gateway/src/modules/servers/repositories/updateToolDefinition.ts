import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Stores a newly discovered definition of a tool of the transaction's tenant; its exposed name stays. */
export async function updateToolDefinition(
  transaction: TenantTransaction,
  input: { readonly id: string; readonly definition: Readonly<Record<string, unknown>> },
): Promise<void> {
  await transaction.database
    .update(serversTool)
    .set({ definition: { ...input.definition }, updatedAt: sql`now()` })
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, input.id)));
}
