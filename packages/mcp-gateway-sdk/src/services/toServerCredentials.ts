import type { IApiError } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
import { z } from "zod";
import { isNullableString } from "./isNullableString.ts";
import { jsonApi } from "./jsonApi.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IServerCredentials } from "../interfaces/IServerCredentials.ts";

/** An OAuth configuration; a gateway before stored secrets answers no `isClientSecretStored`: it stores none. */
const oauthSchema: z.ZodType<NonNullable<IServerCredentials["oauth"]>> = z.object({
  issuer: z.string().nullable(),
  clientId: z.string().nullable(),
  clientSecretReference: z.string().nullable(),
  isClientSecretStored: z.boolean().default(false),
  // Text or `null`: the method itself is not checked.
  tokenEndpointAuthMethod:
    z.custom<NonNullable<IServerCredentials["oauth"]>["tokenEndpointAuthMethod"]>(isNullableString),
  scopes: z.array(z.string()).nullable(),
  redirectUri: z.string().nullable(),
});

/**
 * A credential configuration with its id; a gateway before stored
 * secrets answers no `isSecretStored`: it stores none.
 */
const serverCredentialsSchema: z.ZodType<IServerCredentials> = z.object({
  id: z.string(),
  mode: z.enum(["none", "secret_reference", "dynamic_secret", "stored_secret", "oauth_per_person"]),
  reference: z.string().nullable(),
  isSecretStored: z.boolean().default(false),
  injection: z.enum(["authorization_bearer", "header"]).nullable(),
  headerName: z.string().nullable(),
  oauth: oauthSchema.nullable(),
  updatedAt: timestampSchema.nullable(),
});

/**
 * The credential configuration of a `server-credentials` resource object.
 * Every attribute is checked; anything else is a malformed answer of `operation`.
 * A gateway before stored secrets answers no `isSecretStored` or
 * `oauth.isClientSecretStored`: it stores none.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The credential configuration, or `internal` (`502`) for a malformed answer.
 */
export function toServerCredentials(
  value: unknown,
  operation: string,
): IResult<IServerCredentials, IApiError> {
  return jsonApi.toResource(value, {
    operation,
    type: "server-credentials",
    schema: serverCredentialsSchema,
  });
}
