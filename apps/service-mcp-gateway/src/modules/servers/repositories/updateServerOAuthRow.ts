import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/**
 * Writes the OAuth configuration of an `oauth_per_person` server of the
 * transaction's tenant and returns the changed row. Like the credential,
 * it is its own resource: the server's `updatedAt` stays, and
 * `credentialUpdatedAt` tells a target discovered with the old
 * configuration apart.
 */
export async function updateServerOAuthRow(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly oauth: IServerOAuthConfiguration },
): Promise<IResult<IServerRow, RequestError>> {
  const { oauth } = input;
  return rowOf(
    await transaction.database
      .update(serversServer)
      .set({
        oauthIssuer: oauth.issuer,
        oauthClientId: oauth.client?.clientId ?? null,
        oauthClientSecretReference: oauth.client?.clientSecretReference ?? null,
        oauthClientSecret: oauth.client?.clientSecret ?? null,
        oauthClientAuthMethod: oauth.client?.tokenEndpointAuthMethod ?? null,
        oauthScopes: oauth.scopes === null ? null : [...oauth.scopes],
        credentialUpdatedAt: sql`now()`,
      })
      .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.serverId)))
      .returning(),
    `The OAuth configuration of the server ${input.serverId} was not updated.`,
  );
}
