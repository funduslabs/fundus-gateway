import type { OutboxTransaction } from "@fundusstack/events-server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { executeStatement } from "./executeStatement.ts";

/**
 * The outbox's view of a tenant transaction: its tenant and a way to run
 * statements in it, so the messages commit with the state change.
 */
export function outboxTransactionOf(transaction: ITenantTransaction): OutboxTransaction {
  return {
    tenantId: transaction.tenantId,
    execute: (statement) => executeStatement(transaction.database, statement),
  };
}
