import { and, eq, lt, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";

/**
 * Records an authorization a person started, so its `state` can be used
 * once, and forgets the tenant's authorizations that expired unused.
 */
export async function insertAuthorization(
  transaction: TenantTransaction,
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
