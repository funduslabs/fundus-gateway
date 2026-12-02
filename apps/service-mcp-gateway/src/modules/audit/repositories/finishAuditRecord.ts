import { and, eq } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * Moves an `in_flight` record of the transaction's tenant to its final
 * state, conditional on it still being `in_flight` (ADR 0002 §8.1), so
 * only one of completion, cancellation and the sweeper writes it.
 * `undefined` when another one won.
 */
export async function finishAuditRecord(
  transaction: TenantTransaction,
  id: string,
  values: Omit<PgUpdateSetSource<typeof auditRecord>, "tenantId" | "id" | "state">,
): Promise<AuditRecordRow | undefined> {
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
