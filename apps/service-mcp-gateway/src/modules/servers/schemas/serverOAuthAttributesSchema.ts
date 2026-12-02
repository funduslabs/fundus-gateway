import { z } from "zod";
import { oauthClientAuthMethods } from "../serverConstants.ts";

/**
 * zod twin of `ServerOAuthAttributes`: the OAuth configuration of an
 * `oauth_per_person` server as the gateway answers it (ADR 0025 §1), with
 * the callback URL to register with a pre-registered client.
 */
export const serverOAuthAttributesSchema = z.strictObject({
  issuer: z.string().nullable(),
  clientId: z.string().nullable(),
  clientSecretReference: z.string().nullable(),
  tokenEndpointAuthMethod: z.enum(oauthClientAuthMethods).nullable(),
  scopes: z.array(z.string()).nullable(),
  redirectUri: z.string().nullable(),
});
