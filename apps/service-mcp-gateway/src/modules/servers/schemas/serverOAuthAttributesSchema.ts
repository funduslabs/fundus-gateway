import { z } from "zod";
import { OAUTH_CLIENT_AUTH_METHODS } from "../../../constants/OAUTH_CLIENT_AUTH_METHODS.ts";

/**
 * zod twin of `ServerOAuthAttributes`: the OAuth configuration of an
 * `oauth_per_person` server as the gateway answers it, with
 * the callback URL to register with a pre-registered client, whose secret is a reference, never a value.
 */
export const serverOAuthAttributesSchema = z.strictObject({
  issuer: z.string().nullable(),
  clientId: z.string().nullable(),
  clientSecretReference: z.string().nullable(),
  tokenEndpointAuthMethod: z.enum(OAUTH_CLIENT_AUTH_METHODS).nullable(),
  scopes: z.array(z.string()).nullable(),
  redirectUri: z.string().nullable(),
});
