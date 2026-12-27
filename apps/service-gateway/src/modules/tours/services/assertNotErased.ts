import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";

/**
 * Refuses to store anything about a person who was erased meanwhile: a
 * request whose permission was checked just before could otherwise write
 * their row again after the erasure deleted it. As for a call's record, the
 * person's pseudonym tells, whose mapping the erasure locks and deletes for
 * good; whoever never made a call gets theirs here.
 *
 * @param context - The request, with the pseudonymizer.
 * @param transaction - The tenant transaction that writes about the person.
 * @param userId - The platform's id of the person.
 * @returns Ok for anyone else, `403` for an erased person, or the error of the pseudonym.
 */
export async function assertNotErased(
  context: Pick<IRequestContext, "pseudonymizer">,
  transaction: ITenantTransaction,
  userId: string,
): Promise<IResult<void, IRequestError>> {
  const pseudonym = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId,
  });
  if (pseudonym.isOk) return ok(undefined);
  if (pseudonym.error.code !== "pseudonym_subject_erased") return err(requestErrorOfStack(pseudonym.error));
  return err({ code: "forbidden", detail: "The person was deleted." });
}
