import { z } from "zod";
import { oauthClientAuthMethods } from "../../../constants/oauthClientAuthMethods.ts";

/**
 * zod twin of `ServerOAuthAttributes`: the OAuth configuration of an
 * `oauth_per_person` server as the gateway answers it, with
 * the callback URL to register with a pre-registered client. A stored
 * client secret is never answered, only that one is stored.
 */
export const serverOAuthAttributesSchema = z.strictObject({
  issuer: z.string().nullable(),
  clientId: z.string().nullable(),
  clientSecretReference: z.string().nullable(),
  clientSecretStored: z.boolean(),
  tokenEndpointAuthMethod: z.enum(oauthClientAuthMethods).nullable(),
  scopes: z.array(z.string()).nullable(),
  redirectUri: z.string().nullable(),
});
