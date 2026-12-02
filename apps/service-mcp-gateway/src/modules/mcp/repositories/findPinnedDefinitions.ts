import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversTool } from "../../servers/index.ts";

/**
 * The pinned definitions of tools of the transaction's tenant among
 * `toolIds` that are still `approved`, by tool id: a tool that changed
 * since it was selected for the page has none, and is left out.
 */
export async function findPinnedDefinitions(
  transaction: TenantTransaction,
  toolIds: readonly string[],
): Promise<ReadonlyMap<string, Record<string, unknown>>> {
  if (toolIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ toolId: serversTool.id, definition: serversTool.approvedDefinition })
    .from(serversTool)
    .where(
      and(
        eq(serversTool.tenantId, transaction.tenantId),
        eq(serversTool.status, "approved"),
        sql`${serversTool.id} = any(${sql.param([...toolIds])}::text[])`,
      ),
    );
  return new Map(
    rows.flatMap((row) => (row.definition === null ? [] : [[row.toolId, row.definition] as const])),
  );
}
