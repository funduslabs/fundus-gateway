import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * The current names at their server of the transaction's tenant's tools with the given ids, by id.
 *
 * @param transaction - The tenant transaction to read in.
 * @param toolIds - The IDs of the tools; an empty list sends no query.
 * @returns The names keyed by tool ID; a removed tool is missing.
 */
export async function findToolNames(
  transaction: ITenantTransaction,
  toolIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (toolIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ id: serversTool.id, name: serversTool.name })
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), inArray(serversTool.id, [...toolIds])));
  return new Map(rows.map((row) => [row.id, row.name]));
}
