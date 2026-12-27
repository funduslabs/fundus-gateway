import { and, eq } from "drizzle-orm";
import type { IOAuthClientCredentials } from "@fundusstack/server-sdk/secrets";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/**
 * Stores the client of a target of the transaction's tenant, e.g. with its secret encrypted again.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The ID of the target's server and the client credentials to store.
 */
export async function updateTargetClient(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly client: IOAuthClientCredentials },
): Promise<void> {
  await transaction.database
    .update(connectionsTarget)
    .set({ client: input.client })
    .where(
      and(
        eq(connectionsTarget.tenantId, transaction.tenantId),
        eq(connectionsTarget.serverId, input.serverId),
      ),
    );
}
