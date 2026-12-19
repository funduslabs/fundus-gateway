import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findGrantsOfSubject } from "../repositories/findGrantsOfSubject.ts";

/**
 * Locks every grant to a user until the transaction ends, before anything
 * queues a relationship change: the outbox's relationship lock then comes
 * after the rows, as in a revocation.
 *
 * @param transaction - The tenant transaction that holds the locks.
 * @param input - The ID of the user whose grants to lock.
 */
export async function lockGrantsOfPerson(
  transaction: ITenantTransaction,
  input: { readonly userId: string },
): Promise<void> {
  await findGrantsOfSubject(transaction, { subjectType: "user", subjectId: input.userId });
}
