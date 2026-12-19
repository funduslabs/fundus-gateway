import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findApproval } from "../../approvals/repositories/findApproval.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { findReidentification } from "../repositories/findReidentification.ts";

/**
 * A re-identification of the transaction's tenant with its deadline and its
 * approval request (reason, decision, comment). With `lock: "update"`,
 * both stay locked until the transaction ends, the re-identification
 * first; with `lock: "share"`, the read waits for a change in progress.
 */
export async function readReidentification(
  transaction: TenantTransaction,
  input: { readonly reidentificationId: string; readonly lock?: "update" | "share" },
): Promise<IResult<ReidentificationView | undefined, RequestError>> {
  const found = await findReidentification(transaction, input);
  if (found === undefined) return ok(undefined);
  const approval = await findApproval(transaction, {
    approvalId: found.reidentification.approvalId,
    ...(input.lock === "update" ? { lock: true } : {}),
  });
  if (approval === undefined) {
    return err({
      code: "internal",
      detail: "The request could not be completed.",
      cause: new Error(`The approval of ${input.reidentificationId} is missing.`),
    });
  }
  return ok({ ...found, approval });
}
