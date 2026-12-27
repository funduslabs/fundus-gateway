import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { auditRecordResourceOf } from "./auditRecordResourceOf.ts";
import { findAuditRecord } from "../repositories/findAuditRecord.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `getAuditRecord`: one record of the tenant with the explanation of its
 * decision ("why was this blocked?"). Without `mcp-gateway.read_audit` it
 * is `403`, before the record is looked up; missing or of another tenant
 * it is `404`.
 *
 * @param context - The request's context.
 * @param recordId - The ID of the audit record to read.
 * @returns The `200` answer with the record's resource, or the `403`, `404` or other request error.
 */
export async function getAuditRecord(
  context: IRequestContext,
  recordId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.readAudit]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findAuditRecord(transaction, { recordId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The audit record"));
  return ok(createResourceResult({ status: 200, resource: auditRecordResourceOf(row.value) }));
}
