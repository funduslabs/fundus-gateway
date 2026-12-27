import { type SQL, sql } from "drizzle-orm";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";

/**
 * Runs a statement of the outbox or of the pseudonymisation (`$1`, `$2`, …
 * placeholders) in an open Drizzle transaction and returns its rows. The
 * caller names the rows' type, as `OutboxExecute` of
 * `@fundusstack/server-sdk/events` requires: its statement fixes their columns.
 * @param database - The open transaction.
 * @param statement - The statement's text with `$n` placeholders and their values.
 * @returns The rows the statement returned.
 */
export async function executeStatement<TRow>(
  database: IGatewayTransaction,
  statement: { readonly text: string; readonly values: readonly unknown[] },
): Promise<readonly TRow[]>;
export async function executeStatement(
  database: IGatewayTransaction,
  statement: { readonly text: string; readonly values: readonly unknown[] },
): Promise<readonly unknown[]> {
  const chunks: SQL[] = statement.text
    .split(/\$(\d+)/u)
    .map((chunk, index) => (index % 2 === 0 ? sql.raw(chunk) : sql`${statement.values[Number(chunk) - 1]}`));
  return [...(await database.execute(sql.join(chunks)))];
}
