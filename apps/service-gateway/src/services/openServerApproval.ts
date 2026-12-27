import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { serverApprovalPolicy } from "../constants/serverApprovalPolicy.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import type { IOpenApprovalArgs } from "../interfaces/IOpenApprovalArgs.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { isSecondApproverRequiredFor } from "../repositories/isSecondApproverRequiredFor.ts";
import { openApproval } from "./openApproval.ts";
import { serverAuthorOf } from "./serverAuthorOf.ts";

/**
 * Opens the approval request of a server or of one of its tools, with the
 * rules the tenant has now. Every path that asks for such an approval goes
 * through here. When the tenant asks for a second person, the request
 * follows four eyes and names the author of the server (`serverAuthorOf`),
 * who may not decide it, whoever or whatever asks: not after another person
 * configured the credential, and not when the definition check found
 * changed tools.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server's row, as written, and what `openApproval` needs besides the policy and the author.
 * @returns The stored request, or an internal error when it could not be created or inserted.
 */
export async function openServerApproval(
  transaction: ITenantTransaction,
  input: Omit<IOpenApprovalArgs, "policy" | "author"> & { readonly server: IServerRow },
): Promise<IResult<IApprovalRow, IRequestError>> {
  const { server, ...request } = input;
  if (!(await isSecondApproverRequiredFor(transaction))) {
    return openApproval(transaction, { ...request, policy: serverApprovalPolicy });
  }
  return openApproval(transaction, {
    ...request,
    policy: { ...serverApprovalPolicy, separation: "four_eyes" },
    author: serverAuthorOf(server),
  });
}
