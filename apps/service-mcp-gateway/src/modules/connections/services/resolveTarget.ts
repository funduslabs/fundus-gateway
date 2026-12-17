import { FundusError } from "@fundusstack/core";
import type { OAuthClientCredentials } from "@fundusstack/secrets";
import type { GatewayOAuthClient } from "../../../shared/secrets/interfaces/GatewayOAuthClient.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { oauthRedirectUriOf } from "../../../shared/http/oauthRedirectUriOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { type ServerRow, serverOAuthConfigurationOf } from "../../servers/index.ts";
import { clientName } from "../connectionConstants.ts";
import { connectionsUnavailable } from "../connectionsUnavailable.ts";
import type { ConnectionTarget } from "../interfaces/ConnectionTarget.ts";
import { findTarget } from "../repositories/findTarget.ts";
import { storeTarget } from "../repositories/storeTarget.ts";

/**
 * The target system of an `oauth_per_person` server: the one
 * found before for its URL and OAuth configuration, or found now, outside
 * any transaction: its authorization server from the configured issuer or
 * the server's Protected Resource Metadata, and the configured client (only
 * at its configured issuer) or one registered there for the server's
 * callback URL. A target found for another callback URL is found again. Fails with the codes of
 * `@fundusstack/secrets` (`oauth_discovery_failed`, `oauth_target_unsupported`,
 * …) when the target cannot be used.
 */
export async function resolveTarget(
  context: RequestContext,
  input: { readonly oauth: GatewayOAuthClient; readonly server: ServerRow },
): Promise<ConnectionTarget> {
  const { oauth, server: row } = input;
  const server = { id: row.id, url: row.url, configuredAt: row.credentialUpdatedAt };
  const redirectUri = oauthRedirectUriOf(context, row.id);
  if (redirectUri === undefined) throw connectionsUnavailable("tenant_origin_unknown");
  const known = await withTenantTransactionThrowing(context, (transaction) =>
    findTarget(transaction, server),
  );
  // A client registered for another callback URL (the tenant's origin changed) is not used.
  if (known !== undefined && known.redirectUri === redirectUri) return known;
  const configuration = serverOAuthConfigurationOf(row);
  const { signal } = context.request;
  const target = await oauth.discoverOAuthTarget({
    resource: row.url,
    ...(configuration.issuer === null ? {} : { issuer: configuration.issuer }),
    signal,
  });
  const configured = configuration.client;
  // A pre-registered client is used only at the issuer it was configured with.
  if (configured !== null && configuration.issuer !== null && target.issuer !== configuration.issuer) {
    throw new FundusError("oauth_discovery_failed", "The authorization server names another issuer.", {
      status: 502,
    });
  }
  const client: OAuthClientCredentials =
    configured === null
      ? await oauth.registerClient({
          target,
          tenantId: context.caller.tenantId,
          redirectUris: [redirectUri],
          clientName,
          ...(configuration.scopes === null ? {} : { scopes: configuration.scopes }),
          signal,
        })
      : {
          issuer: target.issuer,
          clientId: configured.clientId,
          tokenEndpointAuthMethod: configured.tokenEndpointAuthMethod,
          ...(configured.clientSecretReference === null
            ? {}
            : { clientSecret: { reference: configured.clientSecretReference } }),
          ...(configured.clientSecret === null
            ? {}
            : { clientSecret: { ciphertext: configured.clientSecret } }),
        };
  return withTenantTransactionThrowing(context, (transaction) =>
    storeTarget(transaction, { server, found: { target, client, redirectUri } }),
  );
}
