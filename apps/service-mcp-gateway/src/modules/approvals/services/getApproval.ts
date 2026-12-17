import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalSubjectTypes } from "../approvalConstants.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { findApproval } from "../repositories/findApproval.ts";
import { canReadApprovals } from "./canReadApprovals.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/** Whether `/v1/approvals` shows requests of the subject type. */
function isListedSubjectType(subjectType: string): boolean {
  return (approvalSubjectTypes as readonly string[]).includes(subjectType);
}

/**
 * `getApproval`: one approval request of the tenant. Without
 * `manage_servers` or `approve_servers` it is `403`, before the request is
 * looked up; missing or of another tenant it is `404`.
 */
export async function getApproval(context: RequestContext, approvalId: string): Promise<OperationResult> {
  if (!(await canReadApprovals(context)))
    throw fundusErrorOf(permissionMissingError([permissions.manageServers, permissions.approveServers]));
  const row = await withTenantTransactionThrowing(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  // A re-identification's request is read only through the re-identification.
  if (row === undefined || !isListedSubjectType(row.subjectType))
    throw fundusErrorOf(notFoundError("The approval"));
  return createResourceResult({ status: 200, resource: approvalResourceOf(row) });
}
