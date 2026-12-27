import { and, eq, sql } from "drizzle-orm";
import { definitionChecksLockKey } from "../../../repositories/definitionChecksLockKey.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";

/**
 * Pauses or resumes every definition check of the transaction's tenant; a
 * resumed check is due at once, so a definition changed meanwhile is found
 * on the next round. A check a replica runs now still finishes. Holds the
 * tenant's `definitionChecksLockKey` exclusive until the transaction ends,
 * so a new server's check is inserted wholly before or after. Returns how
 * many checks changed.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - Whether to pause the checks (true) or resume them (false).
 * @returns The number of checks whose pause changed; `0` when all were already so.
 */
export async function pauseDefinitionChecks(
  transaction: ITenantTransaction,
  input: { readonly isPaused: boolean },
): Promise<number> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(${definitionChecksLockKey(transaction.tenantId)})`,
  );
  const rows = await transaction.database
    .update(serversDefinitionCheck)
    .set(input.isPaused ? { paused: true } : { paused: false, dueAt: sql`now()` })
    .where(
      and(
        eq(serversDefinitionCheck.tenantId, transaction.tenantId),
        eq(serversDefinitionCheck.paused, !input.isPaused),
      ),
    )
    .returning({ serverId: serversDefinitionCheck.serverId });
  return rows.length;
}
