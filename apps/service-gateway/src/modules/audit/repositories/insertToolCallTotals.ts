import { and, eq, lt } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { auditToolCallTotals } from "../../../tables/auditToolCallTotals.ts";
import type { IToolCallTotalsRow } from "../interfaces/IToolCallTotalsRow.ts";

/**
 * Stores the answer for a day unless the day has one: of concurrent requests
 * the first wins, and the others wait for it. Deletes the tenant's rows of
 * days before `oldestDay`, which nobody can ask for any more.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The answer to store, and the oldest day that may still be asked for.
 * @returns The stored row, or `undefined` when the day had an answer already.
 */
export async function insertToolCallTotals(
  transaction: ITenantTransaction,
  input: { readonly row: Omit<IToolCallTotalsRow, "createdAt">; readonly oldestDay: string },
): Promise<IToolCallTotalsRow | undefined> {
  const { database, tenantId } = transaction;
  const [stored] = await database
    .insert(auditToolCallTotals)
    .values({ ...input.row, tenantId })
    .onConflictDoNothing({ target: [auditToolCallTotals.tenantId, auditToolCallTotals.day] })
    .returning();
  await database
    .delete(auditToolCallTotals)
    .where(and(eq(auditToolCallTotals.tenantId, tenantId), lt(auditToolCallTotals.day, input.oldestDay)));
  return stored;
}
