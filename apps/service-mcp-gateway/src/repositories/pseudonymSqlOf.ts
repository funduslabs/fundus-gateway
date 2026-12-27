import type { IPseudonymSql } from "@fundusstack/server-sdk/pseudonymization";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { executeStatement } from "./executeStatement.ts";

/**
 * The pseudonymisation's view of a tenant transaction: its statements run
 * in it, so a pseudonym is assigned in the transaction that writes the
 * call's first audit row.
 *
 * @param transaction - The tenant transaction the pseudonymisation's statements run in.
 * @returns The query runner of `@fundusstack/server-sdk/pseudonymization`.
 */
export function pseudonymSqlOf(transaction: ITenantTransaction): IPseudonymSql {
  return {
    query: (text, values) =>
      executeStatement<Record<string, unknown>>(transaction.database, { text, values }),
  };
}
