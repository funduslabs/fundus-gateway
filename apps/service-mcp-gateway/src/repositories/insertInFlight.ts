import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { auditInFlight } from "../tables/auditInFlight.ts";

/**
 * Records the deadline of an `in_flight` record of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The audit record's ID and when it expires.
 */
export async function insertInFlight(
  transaction: ITenantTransaction,
  input: { readonly recordId: string; readonly expiresAt: Date },
): Promise<void> {
  await transaction.database
    .insert(auditInFlight)
    .values({ tenantId: transaction.tenantId, recordId: input.recordId, expiresAt: input.expiresAt });
}
