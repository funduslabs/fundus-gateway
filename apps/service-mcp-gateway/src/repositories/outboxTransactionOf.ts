import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { executeStatement } from "./executeStatement.ts";

/**
 * The outbox's view of a tenant transaction: its tenant and a way to run
 * statements in it, so the messages commit with the state change.
 *
 * @param transaction - The tenant transaction the outbox writes its messages in.
 * @returns The outbox transaction with the tenant's ID and a statement runner.
 */
export function outboxTransactionOf(transaction: ITenantTransaction): IOutboxTransaction {
  return {
    tenantId: transaction.tenantId,
    execute: (statement) => executeStatement(transaction.database, statement),
  };
}
