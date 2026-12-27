import { and, eq } from "drizzle-orm";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";

/**
 * Stores the tokens of a connection of the transaction's tenant encrypted
 * again; the grant itself did not change, so neither does `updated_at`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The connection's ID and the grant whose access and refresh tokens are stored.
 */
export async function updateConnectionTokens(
  transaction: ITenantTransaction,
  input: { readonly id: string; readonly grant: IOAuthGrant },
): Promise<void> {
  await transaction.database
    .update(connectionsConnection)
    .set({ accessToken: input.grant.accessToken, refreshToken: input.grant.refreshToken ?? null })
    .where(
      and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, input.id)),
    );
}
