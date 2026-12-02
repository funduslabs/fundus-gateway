import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Whether a claim still holds the definition check of a server of the
 * transaction's tenant; the schedule row stays locked until the
 * transaction ends. Lock the server first: every change locks the server
 * before its schedule row.
 */
export async function holdsDefinitionCheck(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly leaseToken: string },
): Promise<boolean> {
  const [row] = await transaction.database
    .select({ leaseToken: serversDefinitionCheck.leaseToken })
    .from(serversDefinitionCheck)
    .where(
      and(
        eq(serversDefinitionCheck.tenantId, transaction.tenantId),
        eq(serversDefinitionCheck.serverId, input.serverId),
      ),
    )
    .limit(1)
    .for("update");
  return row?.leaseToken === input.leaseToken;
}
