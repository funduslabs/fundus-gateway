import { and, eq, lt, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";

/**
 * Records an authorization a person started, so its `state` can be used
 * once, and forgets the tenant's authorizations that expired unused.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The authorization's ID, `state` ID, person, server with its URL and configuration time, and expiry.
 */
export async function insertAuthorization(
  transaction: ITenantTransaction,
  input: {
    readonly id: string;
    readonly stateId: string;
    readonly principalId: string;
    readonly serverId: string;
    readonly serverUrl: string;
    readonly configuredAt: Date | null;
    readonly expiresAt: Date;
  },
): Promise<void> {
  await transaction.database
    .delete(connectionsAuthorization)
    .where(
      and(
        eq(connectionsAuthorization.tenantId, transaction.tenantId),
        lt(connectionsAuthorization.expiresAt, sql`now()`),
      ),
    );
  await transaction.database
    .insert(connectionsAuthorization)
    .values({ tenantId: transaction.tenantId, ...input });
}
