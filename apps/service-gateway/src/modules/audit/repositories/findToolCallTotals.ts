import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { auditToolCallTotals } from "../../../tables/auditToolCallTotals.ts";
import type { IToolCallTotalsRow } from "../interfaces/IToolCallTotalsRow.ts";

/**
 * The stored answer of the transaction's tenant for a day.
 *
 * @param transaction - The tenant transaction to read in.
 * @param day - The day, UTC, as `YYYY-MM-DD`.
 * @returns The row, or `undefined` for a day that was not counted yet.
 */
export async function findToolCallTotals(
  transaction: ITenantTransaction,
  day: string,
): Promise<IToolCallTotalsRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(auditToolCallTotals)
    .where(and(eq(auditToolCallTotals.tenantId, transaction.tenantId), eq(auditToolCallTotals.day, day)));
  return row;
}
