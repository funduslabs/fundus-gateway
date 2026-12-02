import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ToolRow } from "../interfaces/ToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";

/**
 * Finds a tool of the transaction's tenant by its id. With `lock`, the row
 * stays locked until the transaction ends.
 */
export async function findTool(
  transaction: TenantTransaction,
  toolId: string,
  options: { readonly lock?: boolean } = {},
): Promise<ToolRow | undefined> {
  const query = transaction.database
    .select()
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)))
    .limit(1);
  const [row] = options.lock === true ? await query.for("update") : await query;
  return row;
}
