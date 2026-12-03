import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { licenseFollowingLockKey } from "../../../shared/database/licenseFollowingLockKey.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Schedules the first definition check of a new server of the
 * transaction's tenant, one interval from now; `checked` when its tools
 * were just listed. It is paused when the tenant's other checks are,
 * inserted wholly before or after a license event changes that.
 */
export async function insertDefinitionCheck(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly intervalMs: number; readonly checked: boolean },
): Promise<void> {
  // Wholly before or after a license event pauses or resumes the tenant's checks.
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock_shared(${licenseFollowingLockKey(transaction.tenantId)})`,
  );
  await transaction.database.insert(serversDefinitionCheck).values({
    tenantId: transaction.tenantId,
    serverId: input.serverId,
    dueAt: sql`now() + ${input.intervalMs} * interval '1 millisecond'`,
    checkedAt: input.checked ? sql`now()` : null,
    // Paused like the tenant's other checks while its license gives no access (ADR 0032 §4).
    paused: sql`exists (select 1 from ${serversDefinitionCheck} where ${serversDefinitionCheck.tenantId} = ${transaction.tenantId} and ${serversDefinitionCheck.paused})`,
  });
}
