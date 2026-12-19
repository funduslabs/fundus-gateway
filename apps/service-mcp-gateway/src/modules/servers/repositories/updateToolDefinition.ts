import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import type { toolStatuses } from "../../../constants/toolStatuses.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/**
 * Stores a newly listed definition of a tool of the transaction's tenant,
 * its hash and the status it leaves the tool in; its exposed name and the
 * pinned definition stay.
 */
export async function updateToolDefinition(
  transaction: TenantTransaction,
  input: {
    readonly id: string;
    readonly definition: Readonly<Record<string, unknown>>;
    readonly definitionHash: string;
    readonly status: (typeof toolStatuses)[number];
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
