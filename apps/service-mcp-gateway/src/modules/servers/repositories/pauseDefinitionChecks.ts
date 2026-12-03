import { eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Pauses or resumes every definition check of the transaction's tenant
 * (ADR 0032 §4); a resumed check is due at once, so a definition changed
 * meanwhile is found on the next round. A check a replica runs now still
 * finishes. Returns how many checks changed.
 */
export async function pauseDefinitionChecks(
  transaction: TenantTransaction,
  input: { readonly paused: boolean },
): Promise<number> {
  const rows = await transaction.database
    .update(serversDefinitionCheck)
    .set(input.paused ? { paused: true } : { paused: false, dueAt: sql`now()` })
    .where(eq(serversDefinitionCheck.tenantId, transaction.tenantId))
    .returning({ serverId: serversDefinitionCheck.serverId });
  return rows.length;
}
