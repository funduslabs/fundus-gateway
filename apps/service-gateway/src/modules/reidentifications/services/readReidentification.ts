import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findApproval } from "../../../repositories/findApproval.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { findReidentification } from "../repositories/findReidentification.ts";

/**
 * A re-identification of the transaction's tenant with its deadline and its
 * approval request (reason, decision, comment). With `lock: "update"`,
 * both stay locked until the transaction ends, the re-identification
 * first; with `lock: "share"`, the read waits for a change in progress.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The re-identification's ID and, optionally, the lock to take.
 * @returns The view, undefined if the tenant has no such re-identification, or `500` if its approval is missing.
 */
export async function readReidentification(
  transaction: ITenantTransaction,
  input: { readonly reidentificationId: string; readonly lock?: "update" | "share" },
): Promise<IResult<IReidentificationView | undefined, IRequestError>> {
  const found = await findReidentification(transaction, input);
  if (found === undefined) return ok(undefined);
  const approval = await findApproval(transaction, {
    approvalId: found.reidentification.approvalId,
    ...(input.lock === "update" ? { shouldLock: true } : {}),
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
