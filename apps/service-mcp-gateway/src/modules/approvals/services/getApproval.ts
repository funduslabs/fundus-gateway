import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalSubjectTypes } from "../approvalConstants.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { findApproval } from "../repositories/findApproval.ts";
import { canReadApprovals } from "./canReadApprovals.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/** Whether `/v1/approvals` shows requests of the subject type. */
function isListedSubjectType(subjectType: string): boolean {
  return (approvalSubjectTypes as readonly string[]).includes(subjectType);
}

/**
 * `getApproval`: one approval request of the tenant. Without
 * `manage_servers` or `approve_servers` it is `403`, before the request is
 * looked up; missing or of another tenant it is `404`.
 */
export async function getApproval(
  context: RequestContext,
  approvalId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadApprovals(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(permissionMissingError([permissions.manageServers, permissions.approveServers]));
  }
  const row = await withTenantTransaction(context, async (transaction) => {
    const found = await findApproval(transaction, { approvalId });
    // A re-identification's request is read only through the re-identification.
    if (found === undefined || !isListedSubjectType(found.subjectType)) {
      return err(notFoundError("The approval"));
    }
    return ok(found);
  });
  if (!row.isOk) return row;
  return ok(createResourceResult({ status: 200, resource: approvalResourceOf(row.value) }));
}
