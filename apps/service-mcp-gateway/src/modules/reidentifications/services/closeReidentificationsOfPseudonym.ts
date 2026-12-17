import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findOpenReidentificationIds } from "../repositories/findOpenReidentificationIds.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { readReidentification } from "./readReidentification.ts";

/**
 * Closes every open re-identification of a pseudonym whose person the
 * platform deleted, as `subject_erased` with its event, inside the caller's tenant transaction. The caller holds
 * the pseudonym's mapping row locked `FOR UPDATE`, so a
 * request, decision or reveal of it waits for the erasure or ran before.
 * Returns how many were closed.
 */
export async function closeReidentificationsOfPseudonym(
  transaction: TenantTransaction,
  pseudonym: string,
): Promise<IResult<number, RequestError>> {
  let closed = 0;
  for (const reidentificationId of await findOpenReidentificationIds(transaction, pseudonym)) {
    const viewRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
    if (!viewRead.isOk) return viewRead;
    const view = viewRead.value;
    if (view === undefined) continue;
    const row = await closeReidentification(transaction, { view, reason: "subject_erased" });
    if (!row.isOk) return row;
    if (row.value !== undefined) closed += 1;
  }
  return ok(closed);
}
