import { and, eq } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IAuditRecordRow } from "../interfaces/IAuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * Moves an `in_flight` record of the transaction's tenant to its final
 * state, conditional on it still being `in_flight`, so
 * only one of completion, cancellation and the sweeper writes it.
 * `undefined` when another one won.
 *
 * @param transaction - The tenant transaction to write in.
 * @param id - The audit record's ID.
 * @param values - The final values of the record, without its tenant, ID and state.
 * @returns The final record's row, or undefined when it was not `in_flight` (or not found).
 */
export async function finishAuditRecord(
  transaction: ITenantTransaction,
  id: string,
  values: Omit<PgUpdateSetSource<typeof auditRecord>, "tenantId" | "id" | "state">,
): Promise<IAuditRecordRow | undefined> {
  const [row] = await transaction.database
    .update(auditRecord)
    .set({ ...values, state: "final" })
    .where(
      and(
        eq(auditRecord.tenantId, transaction.tenantId),
        eq(auditRecord.id, id),
        eq(auditRecord.state, "in_flight"),
      ),
    )
    .returning();
  return row;
}
