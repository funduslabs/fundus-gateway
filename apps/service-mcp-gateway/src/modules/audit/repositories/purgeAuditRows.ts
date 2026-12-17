import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { auditClient } from "../tables/auditClient.ts";
import { auditInFlight } from "../tables/auditInFlight.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/** One batch of the tenant purge: up to `limit` in-flight deadlines, then audit records, then client numbers of the transaction's tenant. */
export function purgeAuditRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [auditInFlight, auditRecord, auditClient], limit });
}
