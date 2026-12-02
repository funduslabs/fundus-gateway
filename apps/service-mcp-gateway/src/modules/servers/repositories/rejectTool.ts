import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Marks a tool of the transaction's tenant `rejected`: its listed definition was refused (ADR 0013 §3). */
export async function rejectTool(transaction: TenantTransaction, toolId: string): Promise<void> {
  await transaction.database
    .update(serversTool)
    .set({ status: "rejected", updatedAt: sql`now()` })
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)));
}
