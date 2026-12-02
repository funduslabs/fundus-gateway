import { type SQL, sql } from "drizzle-orm";
import type { GatewayTransaction } from "../database/interfaces/GatewayTransaction.ts";

/**
 * Runs a statement of the outbox or of the pseudonymisation (`$1`, `$2`, …
 * placeholders) in an open Drizzle transaction and returns its rows.
 */
export async function executeStatement<TRow>(
  database: GatewayTransaction,
  statement: { readonly text: string; readonly values: readonly unknown[] },
): Promise<readonly TRow[]> {
  const chunks: SQL[] = statement.text
    .split(/\$(\d+)/u)
    .map((chunk, index) => (index % 2 === 0 ? sql.raw(chunk) : sql`${statement.values[Number(chunk) - 1]}`));
  return [...(await database.execute<Record<string, unknown>>(sql.join(chunks)))] as unknown as TRow[];
}
