import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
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
export async function getAuditRecord(
  context: RequestContext,
  recordId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.readAudit]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findAuditRecord(transaction, { recordId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The audit record"));
  return ok(createResourceResult({ status: 200, resource: auditRecordResourceOf(row.value) }));
}
