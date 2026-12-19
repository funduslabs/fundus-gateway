import { type IResult, ok } from "@fundusstack/core";
import type { OperationResult, RequestError } from "@fundusstack/server";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { ApprovalDecisionInput } from "../../approvals/interfaces/ApprovalDecisionInput.ts";
import { findApproval } from "../../approvals/repositories/findApproval.ts";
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
): Promise<IResult<OperationResult, RequestError>> {
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findApproval(transaction, { approvalId: input.approvalId })),
  );
  if (!found.isOk) return found;
  return found.value?.subjectType === "tools"
    ? decideToolApproval(context, input)
    : decideServerApproval(context, input);
}
