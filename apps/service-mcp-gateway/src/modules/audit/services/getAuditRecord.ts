import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { auditRecordResourceOf } from "../mappers/auditRecordResourceOf.ts";
import { findAuditRecord } from "../repositories/findAuditRecord.ts";
import { canReadAudit } from "./canReadAudit.ts";

/**
 * `getAuditRecord`: one record of the tenant with the explanation of its
 * decision ("why was this blocked?"). Missing, of another tenant or without
 * `mcp_gateway.read_audit` it is `404`.
 */
export async function getAuditRecord(context: RequestContext, recordId: string): Promise<OperationResult> {
  if (!(await canReadAudit(context))) throw notFoundError("The audit record");
  const row = await withTenantTransaction(context, (transaction) =>
    findAuditRecord(transaction, { recordId }),
  );
  if (row === undefined) throw notFoundError("The audit record");
  return createResourceResult({ status: 200, resource: auditRecordResourceOf(row) });
}
