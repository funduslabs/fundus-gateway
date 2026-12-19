import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Marks the access token of a person's connection to a server of the
 * transaction's tenant as expired, after the target rejected it, unless it
 * was renewed since that token was read (`accessToken` is its ciphertext).
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The person's principal ID, the server's ID and the ciphertext of the rejected token.
 */
export async function expireAccessToken(
  transaction: ITenantTransaction,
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
