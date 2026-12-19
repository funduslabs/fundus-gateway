import { and, eq, sql } from "drizzle-orm";
import { definitionChecksLockKey } from "../../../shared/database/definitionChecksLockKey.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Pauses or resumes every definition check of the transaction's tenant; a
 * resumed check is due at once, so a definition changed meanwhile is found
 * on the next round. A check a replica runs now still finishes. Holds the
 * tenant's `definitionChecksLockKey` exclusive until the transaction ends,
 * so a new server's check is inserted wholly before or after. Returns how
 * many checks changed.
 */
export async function pauseDefinitionChecks(
  transaction: TenantTransaction,
  input: { readonly paused: boolean },
): Promise<number> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(${definitionChecksLockKey(transaction.tenantId)})`,
  );
  const rows = await transaction.database
    .update(serversDefinitionCheck)
    .set(input.paused ? { paused: true } : { paused: false, dueAt: sql`now()` })
    .where(
      and(
        eq(serversDefinitionCheck.tenantId, transaction.tenantId),
        eq(serversDefinitionCheck.paused, !input.paused),
      ),
    )
    .returning({ serverId: serversDefinitionCheck.serverId });
  return rows.length;
}
