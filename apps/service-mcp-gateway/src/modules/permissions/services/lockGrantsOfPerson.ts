import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findGrantsOfSubject } from "../repositories/findGrantsOfSubject.ts";

/**
 * Locks every grant to a user until the transaction ends, before anything
 * queues a relationship change: the outbox's relationship lock then comes
 * after the rows, as in a revocation (ADR 0032 §2).
 */
export async function lockGrantsOfPerson(
  transaction: TenantTransaction,
  input: { readonly userId: string },
): Promise<void> {
  await findGrantsOfSubject(transaction, { subjectType: "user", subjectId: input.userId });
}
