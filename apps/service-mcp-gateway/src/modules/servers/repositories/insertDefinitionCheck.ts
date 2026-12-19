import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { definitionChecksLockKey } from "../../../repositories/definitionChecksLockKey.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";

/**
 * Schedules the first definition check of a new server of the
 * transaction's tenant, one interval from now; `isChecked` when its tools
 * were just listed. It is paused when the tenant's other checks are,
 * inserted wholly before or after a change of that pause.
 *
 * @param transaction - The tenant transaction to insert in.
 * @param input - The new server's ID, the check interval in milliseconds and whether its tools were just listed.
 */
export async function insertDefinitionCheck(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly intervalMs: number; readonly isChecked: boolean },
): Promise<void> {
  // Wholly before or after the tenant's checks are paused or resumed.
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock_shared(${definitionChecksLockKey(transaction.tenantId)})`,
  );
  await transaction.database.insert(serversDefinitionCheck).values({
    tenantId: transaction.tenantId,
    serverId: input.serverId,
    dueAt: sql`now() + ${input.intervalMs} * interval '1 millisecond'`,
    checkedAt: input.isChecked ? sql`now()` : null,
    // Paused like the tenant's other checks.
    paused: sql`exists (select 1 from ${serversDefinitionCheck} where ${serversDefinitionCheck.tenantId} = ${transaction.tenantId} and ${serversDefinitionCheck.paused})`,
  });
}
