import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findOpenReidentificationIds } from "../repositories/findOpenReidentificationIds.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { readReidentification } from "./readReidentification.ts";

/**
 * Closes every open re-identification of a pseudonym whose person the
 * platform deleted, as `subject_erased` with its event (ADR 0003 §5.1,
 * ADR 0032 §2), inside the caller's tenant transaction. The caller holds
 * the pseudonym's mapping row locked `FOR UPDATE` (ADR 0027 §3), so a
 * request, decision or reveal of it waits for the erasure or ran before.
 * Returns how many were closed.
 */
export async function closeReidentificationsOfPseudonym(
  transaction: TenantTransaction,
  pseudonym: string,
): Promise<number> {
  let closed = 0;
  for (const reidentificationId of await findOpenReidentificationIds(transaction, pseudonym)) {
    const view = await readReidentification(transaction, { reidentificationId, lock: "update" });
    if (view === undefined) continue;
    const row = await closeReidentification(transaction, { view, reason: "subject_erased" });
    if (row !== undefined) closed += 1;
  }
  return closed;
}
