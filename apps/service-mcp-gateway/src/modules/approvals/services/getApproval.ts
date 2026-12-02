import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { findApproval } from "../repositories/findApproval.ts";
import { canReadApprovals } from "./canReadApprovals.ts";

/**
 * `getApproval`: one approval request of the tenant. Missing, of another
 * tenant or without `manage_servers` or `approve_servers` it is `404`.
 */
export async function getApproval(context: RequestContext, approvalId: string): Promise<OperationResult> {
  if (!(await canReadApprovals(context))) throw notFoundError("The approval");
  const row = await withTenantTransaction(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  if (row === undefined) throw notFoundError("The approval");
  return createResourceResult({ status: 200, resource: approvalResourceOf(row) });
}
