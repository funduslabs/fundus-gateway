import { asc, lt, sql } from "drizzle-orm";
import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import { auditInFlight } from "../../../tables/auditInFlight.ts";

/**
 * The `in_flight` records of every tenant whose deadline passed, oldest
 * first: their tenant and id only. Runs in a transaction of the audit
 * sweeper (`withAuditSweeperTransactionThrowing`), which reads `audit_in_flight`
 * and nothing else.
 *
 * @param database - The audit sweeper's transaction, across tenants.
 * @param input - The most records to return.
 * @returns The tenant ID and record ID of each stale record, oldest deadline first.
 */
export function findStaleCallRecords(
  database: IGatewayTransaction,
  input: { readonly limit: number },
): Promise<{ readonly tenantId: string; readonly id: string }[]> {
  return database
    .select({ tenantId: auditInFlight.tenantId, id: auditInFlight.recordId })
    .from(auditInFlight)
    .where(lt(auditInFlight.expiresAt, sql`now()`))
    .orderBy(asc(auditInFlight.expiresAt))
    .limit(input.limit);
}
