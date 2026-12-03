import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { canReidentify } from "./canReidentify.ts";

/**
 * `getReidentification`: one re-identification of the tenant, without the
 * identity. Missing, of another tenant, or for anyone but a person with
 * both permissions of ADR 0003 §3.2, it is `404`.
 */
export async function getReidentification(
  context: RequestContext,
  reidentificationId: string,
): Promise<OperationResult> {
  if (!(await canReidentify(context))) throw notFoundError("The re-identification");
  const view = await withTenantTransaction(context, (transaction) =>
    readReidentification(transaction, { reidentificationId, lock: "share" }),
  );
  if (view === undefined) throw notFoundError("The re-identification");
  return createResourceResult({ status: 200, resource: reidentificationResourceOf(view) });
}
