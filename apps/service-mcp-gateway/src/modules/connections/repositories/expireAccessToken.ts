import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Marks the access token of a person's connection to a server of the
 * transaction's tenant as expired, after the target rejected it, unless it
 * was renewed since that token was read (`accessToken` is its ciphertext).
 */
export async function expireAccessToken(
  transaction: TenantTransaction,
  input: { readonly principalId: string; readonly serverId: string; readonly accessToken: string },
): Promise<void> {
  await transaction.database
    .update(connectionsConnection)
    .set({ expiresAt: sql`now() - interval '1 second'` })
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.principalId, input.principalId),
        eq(connectionsConnection.serverId, input.serverId),
        eq(connectionsConnection.accessToken, input.accessToken),
      ),
    );
}
