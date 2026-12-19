import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";

/**
 * Finds a tool of the transaction's tenant by its id. With `shouldLock`, the row
 * stays locked until the transaction ends.
 *
 * @param transaction - The tenant transaction to read in.
 * @param toolId - The tool's ID.
 * @param options - Whether to lock the tool's row; by default it is not locked.
 * @returns The tool's row, or undefined if the tenant has no such tool.
 */
export async function findTool(
  transaction: ITenantTransaction,
  toolId: string,
  options: { readonly shouldLock?: boolean } = {},
): Promise<IToolRow | undefined> {
  const query = transaction.database
    .select()
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)))
    .limit(1);
  const [row] = options.shouldLock === true ? await query.for("update") : await query;
  return row;
}
