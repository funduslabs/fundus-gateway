import { and, eq } from "drizzle-orm";
import type { OAuthClientCredentials } from "@fundusstack/secrets";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/** Stores the client of a target of the transaction's tenant, e.g. with its secret encrypted again. */
export async function updateTargetClient(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly client: OAuthClientCredentials },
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
