import { and, eq } from "drizzle-orm";
import type { OAuthGrant } from "@fundusstack/secrets";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Stores the tokens of a connection of the transaction's tenant encrypted
 * again; the grant itself did not change, so neither does `updated_at`.
 */
export async function updateConnectionTokens(
  transaction: TenantTransaction,
  input: { readonly id: string; readonly grant: OAuthGrant },
): Promise<void> {
  await transaction.database
    .update(connectionsConnection)
    .set({ accessToken: input.grant.accessToken, refreshToken: input.grant.refreshToken ?? null })
    .where(
      and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, input.id)),
    );
}
