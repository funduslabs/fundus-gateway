import type { PseudonymSql } from "@funduslabs/pseudonymization";
import type { TenantTransaction } from "../database/interfaces/TenantTransaction.ts";
import { executeStatement } from "../outbox/executeStatement.ts";

/**
 * The pseudonymisation's view of a tenant transaction: its statements run
 * in it, so a pseudonym is assigned in the transaction that writes the
 * call's first audit row (ADR 0003 §2.1).
 */
export function pseudonymSqlOf(transaction: TenantTransaction): PseudonymSql {
  return {
    query: (text, values) =>
      executeStatement<Record<string, unknown>>(transaction.database, { text, values }),
  };
}
