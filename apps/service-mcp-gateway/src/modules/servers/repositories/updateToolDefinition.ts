import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { TOOL_STATUSES } from "../../../constants/TOOL_STATUSES.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * Stores a newly listed definition of a tool of the transaction's tenant,
 * its hash and the status it leaves the tool in; its exposed name and the
 * pinned definition stay.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The tool's ID, its listed definition with that definition's hash, and its new status.
 */
export async function updateToolDefinition(
  transaction: ITenantTransaction,
  input: {
    readonly id: string;
    readonly definition: Readonly<Record<string, unknown>>;
    readonly definitionHash: string;
    readonly status: (typeof TOOL_STATUSES)[number];
  },
): Promise<void> {
  await transaction.database
    .update(serversTool)
    .set({
      definition: { ...input.definition },
      definitionHash: input.definitionHash,
      status: input.status,
      updatedAt: sql`now()`,
    })
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, input.id)));
}
