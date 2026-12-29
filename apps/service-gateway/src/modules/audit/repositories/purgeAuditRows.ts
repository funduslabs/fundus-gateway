import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { auditClient } from "../../../tables/auditClient.ts";
import { auditInFlight } from "../../../tables/auditInFlight.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import { auditToolCallTotals } from "../../../tables/auditToolCallTotals.ts";

/**
 * One batch of the tenant purge: up to `limit` in-flight deadlines, then audit records, client numbers and tool-call totals of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of rows deleted, `0` when the tenant has no audit rows left.
 */
export function purgeAuditRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [auditInFlight, auditRecord, auditClient, auditToolCallTotals],
    limit,
  });
}
