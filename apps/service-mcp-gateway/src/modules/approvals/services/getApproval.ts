import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalSubjectTypes } from "../approvalConstants.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { findApproval } from "../repositories/findApproval.ts";
import { canReadApprovals } from "./canReadApprovals.ts";

/** Whether `/v1/approvals` shows requests of the subject type. */
function isListedSubjectType(subjectType: string): boolean {
  return (approvalSubjectTypes as readonly string[]).includes(subjectType);
}

/**
 * `getApproval`: one approval request of the tenant. Missing, of another
 * tenant or without `manage_servers` or `approve_servers` it is `404`.
 */
export async function getApproval(context: RequestContext, approvalId: string): Promise<OperationResult> {
  if (!(await canReadApprovals(context))) throw notFoundError("The approval");
  const row = await withTenantTransaction(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  // A re-identification's request is read only through the re-identification (ADR 0003 §3.7).
  if (row === undefined || !isListedSubjectType(row.subjectType)) throw notFoundError("The approval");
  return createResourceResult({ status: 200, resource: approvalResourceOf(row) });
}
