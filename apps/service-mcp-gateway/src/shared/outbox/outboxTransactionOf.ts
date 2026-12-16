import type { OutboxTransaction } from "@fundusstack/events-server";
import type { TenantTransaction } from "../database/interfaces/TenantTransaction.ts";
import { executeStatement } from "./executeStatement.ts";

/**
 * The outbox's view of a tenant transaction: its tenant and a way to run
 * statements in it, so the messages commit with the state change.
 */
export function outboxTransactionOf(transaction: TenantTransaction): OutboxTransaction {
  return {
    tenantId: transaction.tenantId,
    execute: (statement) => executeStatement(transaction.database, statement),
  };
}
