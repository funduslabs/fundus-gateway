import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { OAuthClientCredentials } from "@fundusstack/secrets";
import type { OAuthConnectionClient } from "@fundusstack/secrets";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverOAuthConfigurationOf } from "../../../services/serverOAuthConfigurationOf.ts";
import { CLIENT_NAME } from "../constants/CLIENT_NAME.ts";
import { connectionsUnavailable } from "../errors/connectionsUnavailable.ts";
import type { IConnectionTarget } from "../../../interfaces/IConnectionTarget.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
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
 *
 * @param context - The request context, whose tenant origin gives the callback URL.
 * @param input - The tenant's OAuth connections client and the server's row.
 * @returns The stored target with its client and callback URL, or `connections_unavailable` without a tenant origin.
 */
export async function resolveTarget(
  context: IRequestContext,
  input: { readonly oauth: OAuthConnectionClient; readonly server: IServerRow },
): Promise<IResult<IConnectionTarget, RequestError>> {
  const { oauth, server: row } = input;
  const server = { id: row.id, url: row.url, configuredAt: row.credentialUpdatedAt };
  const redirectUri = oauthRedirectUriOf(context, row.id);
  if (redirectUri === undefined) return err(connectionsUnavailable("tenant_origin_unknown"));
  const known = await withTenantTransaction(context, async (transaction) =>
    ok(await findTarget(transaction, server)),
  );
  if (!known.isOk) return known;
  // A client registered for another callback URL (the tenant's origin changed) is not used.
  if (known.value !== undefined && known.value.redirectUri === redirectUri) return ok(known.value);
  const configuration = serverOAuthConfigurationOf(row);
  const { signal } = context.request;
  const discovered = await oauth.discoverOAuthTarget({
    resource: row.url,
    ...(configuration.issuer === null ? {} : { issuer: configuration.issuer }),
    signal,
  });
  if (!discovered.isOk) return err(requestErrorOfStack(discovered.error));
  const target = discovered.value;
  const configured = configuration.client;
  // A pre-registered client is used only at the issuer it was configured with.
  if (configured !== null && configuration.issuer !== null && target.issuer !== configuration.issuer) {
    return err({ code: "oauth_discovery_failed", detail: "The authorization server names another issuer." });
  }
  let client: OAuthClientCredentials;
  if (configured === null) {
    const registered = await oauth.registerClient({
      target,
      tenantId: context.caller.tenantId,
      redirectUris: [redirectUri],
      clientName: CLIENT_NAME,
      ...(configuration.scopes === null ? {} : { scopes: configuration.scopes }),
      signal,
    });
    if (!registered.isOk) return err(requestErrorOfStack(registered.error));
    client = registered.value;
  } else {
    client = {
      issuer: target.issuer,
      clientId: configured.clientId,
      tokenEndpointAuthMethod: configured.tokenEndpointAuthMethod,
      ...(configured.clientSecretReference === null
        ? {}
        : { clientSecret: { reference: configured.clientSecretReference } }),
      ...(configured.clientSecret === null ? {} : { clientSecret: { ciphertext: configured.clientSecret } }),
    };
  }
  return withTenantTransaction(context, (transaction) =>
    storeTarget(transaction, { server, found: { target, client, redirectUri } }),
  );
}
