import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type {
  IOAuthClientCredentials,
  IOAuthConnectionClient,
  IOAuthTarget,
} from "@fundusstack/server-sdk/secrets";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import { serverOAuthConfigurationOf } from "../../../services/serverOAuthConfigurationOf.ts";
import { CLIENT_NAME } from "../constants/CLIENT_NAME.ts";
import { connectionsUnavailable } from "../errors/connectionsUnavailable.ts";
import type { IConnectionTarget } from "../../../interfaces/IConnectionTarget.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
import { readAuthenticationChallenge } from "./readAuthenticationChallenge.ts";
import { storeTarget } from "../repositories/storeTarget.ts";

/**
 * The pre-registered client of a server's OAuth configuration, at the target's issuer.
 *
 * @param target - The target's authorization server.
 * @param configured - The configured client.
 * @returns The client's credentials, its secret as a reference.
 */
function configuredClientOf(
  target: IOAuthTarget,
  configured: NonNullable<IServerOAuthConfiguration["client"]>,
): IOAuthClientCredentials {
  return {
    issuer: target.issuer,
    clientId: configured.clientId,
    tokenEndpointAuthMethod: configured.tokenEndpointAuthMethod,
    ...(configured.clientSecretReference === null
      ? {}
      : { clientSecret: { reference: configured.clientSecretReference } }),
  };
}

/**
 * The gateway's client at the target: the configured one, only at its
 * configured issuer, or one registered there for the server's callback URL.
 *
 * @param context - The request context, with the tenant and the request's signal.
 * @param input - The tenant's OAuth connections client, the target, the server's OAuth configuration and the callback URL.
 * @returns The client's credentials, or the error of the issuer check or the registration.
 */
async function clientAt(
  context: IRequestContext,
  input: {
    readonly oauth: IOAuthConnectionClient;
    readonly target: IOAuthTarget;
    readonly configuration: IServerOAuthConfiguration;
    readonly redirectUri: string;
  },
): Promise<IResult<IOAuthClientCredentials, IRequestError>> {
  const { target, configuration } = input;
  const configured = configuration.client;
  // A pre-registered client is used only at the issuer it was configured with.
  if (configured !== null && configuration.issuer !== null && target.issuer !== configuration.issuer) {
    return err({ code: "oauth_discovery_failed", detail: "The authorization server names another issuer." });
  }
  if (configured !== null) return ok(configuredClientOf(target, configured));
  const registered = await input.oauth.registerClient({
    target,
    tenantId: context.caller.tenantId,
    redirectUris: [input.redirectUri],
    clientName: CLIENT_NAME,
    ...(configuration.scopes === null ? {} : { scopes: configuration.scopes }),
    signal: context.request.signal,
  });
  if (!registered.isOk) return err(requestErrorOfStack(registered.error));
  return ok(registered.value);
}

/**
 * The target system of an `oauth_per_person` server: the one
 * found before for its URL and OAuth configuration, or found now, outside
 * any transaction: its authorization server from the configured issuer or
 * the server's Protected Resource Metadata, at the address its challenge names
 * or else at the well-known ones, and the configured client (only
 * at its configured issuer) or one registered there for the server's
 * callback URL. A target found for another callback URL is found again. Fails with the codes of
 * `@fundusstack/server-sdk/secrets` (`oauth_discovery_failed`, `oauth_target_unsupported`,
 * …) when the target cannot be used.
 *
 * @param context - The request context, whose tenant origin gives the callback URL.
 * @param input - The tenant's OAuth connections client and the server's row.
 * @returns The stored target with its client and callback URL, or `connections_unavailable` without a tenant origin.
 */
export async function resolveTarget(
  context: IRequestContext,
  input: { readonly oauth: IOAuthConnectionClient; readonly server: IServerRow },
): Promise<IResult<IConnectionTarget, IRequestError>> {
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
  const wwwAuthenticate = await readAuthenticationChallenge(context, row.url);
  const discovered = await oauth.discoverOAuthTarget({
    resource: row.url,
    ...(wwwAuthenticate === undefined ? {} : { wwwAuthenticate }),
    ...(configuration.issuer === null ? {} : { issuer: configuration.issuer }),
    signal: context.request.signal,
  });
  if (!discovered.isOk) return err(requestErrorOfStack(discovered.error));
  const target = discovered.value;
  const client = await clientAt(context, { oauth, target, configuration, redirectUri });
  if (!client.isOk) return client;
  return withTenantTransaction(context, (transaction) =>
    storeTarget(transaction, { server, found: { target, client: client.value, redirectUri } }),
  );
}
