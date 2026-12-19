import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { ICitedAuditRecord } from "../interfaces/ICitedAuditRecord.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * The audit records of the transaction's tenant with the given ids, with
 * their principal and client only; ids of other tenants or of no record are
 * missing from the result.
 *
 * @param transaction - The tenant transaction to read in.
 * @param ids - The IDs of the cited audit records.
 * @returns The records' IDs with their principal and client, in no particular order.
 */
export async function findCitedAuditRecords(
  transaction: ITenantTransaction,
  ids: readonly string[],
): Promise<ICitedAuditRecord[]> {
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
