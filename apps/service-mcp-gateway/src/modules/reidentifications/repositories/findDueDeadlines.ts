import { sql } from "drizzle-orm";
import type { GatewayTransaction } from "../../../shared/database/interfaces/GatewayTransaction.ts";
import type { ReidentificationDeadline } from "../interfaces/ReidentificationDeadline.ts";

/**
 * Reads up to `limit` deadlines of every tenant that are due, or that
 * belong to a request older than `restoredAt`, oldest first, leaving out
 * the re-identifications in `skipped` (closings that failed and wait for
 * their retry), in a transaction of the sweeper
 * (`withReidentificationSweeperTransactionThrowing`). Nothing is claimed: each one
 * is closed under a lock in its tenant's transaction, so two replicas that
 * find the same deadline close it once.
 */
export async function findDueDeadlines(
  database: GatewayTransaction,
  input: {
    readonly limit: number;
    readonly restoredAt: Date | undefined;
    readonly skipped: readonly string[];
  },
): Promise<ReidentificationDeadline[]> {
  const restoredAt = input.restoredAt?.toISOString() ?? null;
  const skipped = `{${input.skipped.join(",")}}`;
  const rows = await database.execute<{ tenant_id: string; reidentification_id: string }>(sql`
    select tenant_id, reidentification_id from mcp_gateway.reidentifications_deadline
    where (due_at <= now() or opened_at < ${restoredAt}::timestamptz)
      and reidentification_id <> all(${skipped}::text[])
    order by due_at
    limit ${input.limit}`);
  return [...rows].map((row) => ({ tenantId: row.tenant_id, reidentificationId: row.reidentification_id }));
}
