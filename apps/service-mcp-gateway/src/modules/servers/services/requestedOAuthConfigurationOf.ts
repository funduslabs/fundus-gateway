import type { z } from "zod";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import type { serverOAuthUpdateSchema } from "../schemas/serverOAuthUpdateSchema.ts";

/**
 * The configuration a document asks for; `null` members are discovered, registered or the target's.
 *
 * @param oauth - The requested OAuth configuration, or `null`.
 * @returns The configuration, its client secret as a reference to a platform secret.
 */
export function requestedOAuthConfigurationOf(
  oauth: z.output<typeof serverOAuthUpdateSchema> | null,
): IServerOAuthConfiguration {
  return {
    issuer: oauth?.issuer ?? null,
    client: oauth === null ? null : clientOf(oauth),
    scopes: oauth?.scopes ?? null,
  };
}

/**
 * The client registered beforehand that a document asks for; without a method, `none` for a public client and
 * `client_secret_basic` for one with a secret.
 *
 * @param oauth - The requested OAuth configuration.
 * @returns The client, or `null` without a client ID.
 */
function clientOf(oauth: z.output<typeof serverOAuthUpdateSchema>): IServerOAuthConfiguration["client"] {
  if (oauth.clientId === undefined) return null;
  return {
    clientId: oauth.clientId,
    clientSecretReference: oauth.clientSecretReference ?? null,
    tokenEndpointAuthMethod:
      oauth.tokenEndpointAuthMethod ??
      (oauth.clientSecretReference === undefined ? "none" : "client_secret_basic"),
  };
}
