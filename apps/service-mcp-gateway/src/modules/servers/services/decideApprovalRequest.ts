import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOperationResult, IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IApprovalDecisionArgs } from "../../../interfaces/IApprovalDecisionArgs.ts";
import { findApproval } from "../../../repositories/findApproval.ts";
import { decideServerApproval } from "./decideServerApproval.ts";
import { decideToolApproval } from "./decideToolApproval.ts";

/**
 * `approveApproval` and `rejectApproval`: decides a request with the
 * decision service of its subject type, a server's
 * (`decideServerApproval`) or a tool's (`decideToolApproval`). Each checks
 * the caller's permission and answers `404` for a request it may not see.
 *
 * @param context - The request, with the caller who decides.
 * @param input - The approval request's ID, the outcome and the reason, required for a rejection.
 * @returns The result of the server's or tool's decision service, or the read error.
 */
export async function decideApprovalRequest(
  context: IRequestContext,
  input: IApprovalDecisionArgs,
): Promise<IResult<IOperationResult, IRequestError>> {
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findApproval(transaction, { approvalId: input.approvalId })),
  );
  if (!found.isOk) return found;
  return found.value?.subjectType === "tools"
    ? decideToolApproval(context, input)
    : decideServerApproval(context, input);
}
