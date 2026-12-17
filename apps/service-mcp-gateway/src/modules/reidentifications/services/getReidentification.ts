import { err, type IResult, ok } from "@fundusstack/core";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { requireReidentificationAccess } from "./canReidentify.ts";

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
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const view = await withTenantTransaction(context, async (transaction) => {
    const foundRead = await readReidentification(transaction, { reidentificationId, lock: "share" });
    if (!foundRead.isOk) return foundRead;
    const found = foundRead.value;
    return found === undefined ? err(notFoundError("The re-identification")) : ok(found);
  });
  if (!view.isOk) return view;
  return ok(createResourceResult({ status: 200, resource: reidentificationResourceOf(view.value) }));
}
