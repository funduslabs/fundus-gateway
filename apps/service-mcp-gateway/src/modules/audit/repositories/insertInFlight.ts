import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { auditInFlight } from "../tables/auditInFlight.ts";

/** Records the deadline of an `in_flight` record of the transaction's tenant. */
export async function insertInFlight(
  transaction: TenantTransaction,
  input: { readonly recordId: string; readonly expiresAt: Date },
): Promise<void> {
  await transaction.database
    .insert(auditInFlight)
    .values({ tenantId: transaction.tenantId, recordId: input.recordId, expiresAt: input.expiresAt });
}
