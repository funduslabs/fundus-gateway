import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ToolRow } from "../interfaces/ToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Finds a tool of the transaction's tenant by its id. */
export async function findTool(transaction: TenantTransaction, toolId: string): Promise<ToolRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)))
    .limit(1);
  return row;
}
