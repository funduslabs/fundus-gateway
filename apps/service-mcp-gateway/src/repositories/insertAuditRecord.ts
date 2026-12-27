import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IAuditRecordRow } from "../interfaces/IAuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * Inserts an audit record of the transaction's tenant, `in_flight` or `final`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param values - The record's values without its tenant, which the transaction gives.
 * @returns The inserted row, or `internal` when no row was returned.
 */
export async function insertAuditRecord(
  transaction: ITenantTransaction,
  values: Omit<typeof auditRecord.$inferInsert, "tenantId">,
): Promise<IResult<IAuditRecordRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(auditRecord)
      .values({ ...values, tenantId: transaction.tenantId })
      .returning(),
    "The audit record was not inserted.",
  );
}
