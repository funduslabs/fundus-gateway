import type { IResult } from "@fundusstack/core";
import { rowOf } from "./rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IAuditRecordRow } from "../interfaces/IAuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/** Inserts an audit record of the transaction's tenant, `in_flight` or `final`. */
export async function insertAuditRecord(
  transaction: ITenantTransaction,
  values: Omit<typeof auditRecord.$inferInsert, "tenantId">,
): Promise<IResult<IAuditRecordRow, RequestError>> {
  return rowOf(
    await transaction.database
      .insert(auditRecord)
      .values({ ...values, tenantId: transaction.tenantId })
      .returning(),
    "The audit record was not inserted.",
  );
}
