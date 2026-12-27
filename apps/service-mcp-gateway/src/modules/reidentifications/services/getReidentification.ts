import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { requireReidentificationAccess } from "./requireReidentificationAccess.ts";

/**
 * `getReidentification`: one re-identification of the tenant, without the
 * identity. Before it is looked up, anyone without both permissions of a
 * re-identification (only people hold `reidentify_audit`) is refused with
 * `403` `permission_missing`; missing or of another tenant it
 * is `404`.
 *
 * @param context - The request's context.
 * @param reidentificationId - The ID of the re-identification to read.
 * @returns The `200` answer with the re-identification's resource, or the `403`, `404` or other request error.
 */
export async function getReidentification(
  context: IRequestContext,
  reidentificationId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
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
