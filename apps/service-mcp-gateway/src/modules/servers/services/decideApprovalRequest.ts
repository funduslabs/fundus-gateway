import type { OperationResult } from "@fundusstack/server";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { type ApprovalDecisionInput, findApproval } from "../../approvals/index.ts";
import { decideServerApproval } from "./decideServerApproval.ts";
import { decideToolApproval } from "./decideToolApproval.ts";

/**
 * `approveApproval` and `rejectApproval`: decides a request with the
 * decision service of its subject type, a server's
 * (`decideServerApproval`) or a tool's (`decideToolApproval`). Each checks
 * the caller's permission and answers `404` for a request it may not see.
 */
export async function decideApprovalRequest(
  context: RequestContext,
  input: ApprovalDecisionInput,
): Promise<OperationResult> {
  const found = await withTenantTransactionThrowing(context, (transaction) =>
    findApproval(transaction, { approvalId: input.approvalId }),
  );
  return found?.subjectType === "tools"
    ? decideToolApproval(context, input)
    : decideServerApproval(context, input);
}
