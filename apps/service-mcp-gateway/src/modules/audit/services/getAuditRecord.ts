import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { auditRecordResourceOf } from "../mappers/auditRecordResourceOf.ts";
import { findAuditRecord } from "../repositories/findAuditRecord.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `getAuditRecord`: one record of the tenant with the explanation of its
 * decision ("why was this blocked?"). Without `mcp-gateway.read_audit` it
 * is `403`, before the record is looked up; missing or of another tenant
 * it is `404`.
 */
export async function getAuditRecord(context: RequestContext, recordId: string): Promise<OperationResult> {
  if (!(await canReadAudit(context))) throw permissionMissingError([permissions.readAudit]);
  const row = await withTenantTransaction(context, (transaction) =>
    findAuditRecord(transaction, { recordId }),
  );
  if (row === undefined) throw notFoundError("The audit record");
  return createResourceResult({ status: 200, resource: auditRecordResourceOf(row) });
}
