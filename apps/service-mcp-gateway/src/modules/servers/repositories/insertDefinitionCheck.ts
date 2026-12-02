import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Schedules the first definition check of a new server of the
 * transaction's tenant, one interval from now; `checked` when its tools
 * were just listed.
 */
export async function insertDefinitionCheck(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly intervalMs: number; readonly checked: boolean },
): Promise<void> {
  await transaction.database.insert(serversDefinitionCheck).values({
    tenantId: transaction.tenantId,
    serverId: input.serverId,
    dueAt: sql`now() + ${input.intervalMs} * interval '1 millisecond'`,
    checkedAt: input.checked ? sql`now()` : null,
  });
}
