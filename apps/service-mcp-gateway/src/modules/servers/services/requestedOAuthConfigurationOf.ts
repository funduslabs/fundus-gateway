import { err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { z } from "zod";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import type { serverOAuthUpdateSchema } from "../schemas/serverOAuthUpdateSchema.ts";

/**
 * The configuration a document asks for, with a client secret given as a value encrypted.
 *
 * @param context - The request, with the caller's tenant and the OAuth connections.
 * @param oauth - The requested OAuth configuration, or `null`.
 * @returns The configuration, or the error of the encryption.
 */
export async function requestedOAuthConfigurationOf(
  context: IRequestContext,
  oauth: z.output<typeof serverOAuthUpdateSchema> | null,
): Promise<IResult<IServerOAuthConfiguration, IRequestError>> {
  const { clientId, clientSecret, issuer } = oauth ?? {};
  // The schema requires the issuer and the client id with a secret.
  const stored =
    clientSecret === undefined || clientId === undefined || issuer === undefined
      ? ok(null)
      : await storedClientSecretOf(context, { issuer, clientId, clientSecret });
  if (!stored.isOk) return stored;
  return ok(requestedOf(oauth, stored.value));
}

/**
 * The configuration a document asks for, with its client secret as
 * `clientSecret` encrypted; `null` members are discovered, registered or the
 * target's.
 */
function requestedOf(
  oauth: z.output<typeof serverOAuthUpdateSchema> | null,
  clientSecret: string | null,
): IServerOAuthConfiguration {
  return {
    issuer: oauth?.issuer ?? null,
    client: oauth === null ? null : clientOf(oauth, clientSecret),
    scopes: oauth?.scopes ?? null,
  };
}

/**
 * The client registered beforehand that a document asks for; without a method, `none` for a public client and
 * `client_secret_basic` for one with a secret.
 *
 * @param oauth - The requested OAuth configuration.
 * @param clientSecret - Its client secret, encrypted; `null` without one.
 * @returns The client, or `null` without a client ID.
 */
function clientOf(
  oauth: z.output<typeof serverOAuthUpdateSchema>,
  clientSecret: string | null,
): IServerOAuthConfiguration["client"] {
  if (oauth.clientId === undefined) return null;
  return {
    clientId: oauth.clientId,
    clientSecretReference: oauth.clientSecretReference ?? null,
    clientSecret,
    tokenEndpointAuthMethod:
      oauth.tokenEndpointAuthMethod ??
      (oauth.clientSecretReference === undefined && clientSecret === null ? "none" : "client_secret_basic"),
  };
}

/**
 * A pre-registered client's secret encrypted with the data key of the
 * caller's tenant, bound to the tenant, issuer and client id.
 */
async function storedClientSecretOf(
  context: IRequestContext,
  input: { readonly issuer: string; readonly clientId: string; readonly clientSecret: string },
): Promise<IResult<string, IRequestError>> {
  const tenantId = context.caller.tenantId;
  const oauth = await context.oauthConnections.clientOf(tenantId);
  if (!oauth.isOk) return oauth;
  const encrypted = oauth.value.encryptClientSecret({ ...input, tenantId });
  return encrypted.isOk ? ok(encrypted.value.ciphertext) : err(requestErrorOfStack(encrypted.error));
}
