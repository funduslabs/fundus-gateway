import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { CitedAuditRecord } from "../interfaces/CitedAuditRecord.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * The audit records of the transaction's tenant with the given ids, with
 * their principal and client only; ids of other tenants or of no record are
 * missing from the result.
 */
export async function findCitedAuditRecords(
  transaction: TenantTransaction,
  ids: readonly string[],
): Promise<CitedAuditRecord[]> {
  if (ids.length === 0) return [];
  return transaction.database
    .select({
      id: auditRecord.id,
      principalType: auditRecord.principalType,
      principal: auditRecord.principal,
      clientId: auditRecord.clientId,
      clientNumber: auditRecord.clientNumber,
      clientName: auditRecord.clientName,
    })
    .from(auditRecord)
    .where(and(eq(auditRecord.tenantId, transaction.tenantId), inArray(auditRecord.id, [...ids])));
}
