import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { requireReidentificationAccess } from "./canReidentify.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `getReidentification`: one re-identification of the tenant, without the
 * identity. Before it is looked up, a service account is refused with
 * `403` `person_required` and anyone without both permissions of a
 * re-identification with `403` `permission_missing`; missing or of another tenant it
 * is `404`.
 */
export async function getReidentification(
  context: RequestContext,
  reidentificationId: string,
): Promise<OperationResult> {
  await requireReidentificationAccess(context);
  const view = await withTenantTransactionThrowing(context, (transaction) =>
    readReidentification(transaction, { reidentificationId, lock: "share" }),
  );
  if (view === undefined) throw fundusErrorOf(notFoundError("The re-identification"));
  return createResourceResult({ status: 200, resource: reidentificationResourceOf(view) });
}
