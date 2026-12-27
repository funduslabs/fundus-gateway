import type { IServerCredentialsChanges } from "../interfaces/IServerCredentialsChanges.ts";
import type { IServerCredentialsUpdateAttributes } from "../interfaces/IServerCredentialsUpdateAttributes.ts";

/**
 * The attributes of `PATCH /v1/servers/{id}/credentials` for the changes a
 * caller passed to `servers.updateCredentials`.
 *
 * @param changes - The new credential configuration of the server.
 * @returns The same configuration as the body's attributes, with its scopes copied.
 */
export function serverCredentialsAttributesOf(
  changes: IServerCredentialsChanges,
  // openapi-fetch leaves a member that can only be null out of the type it takes as a body.
): Exclude<IServerCredentialsUpdateAttributes, { reference: null }>;
export function serverCredentialsAttributesOf(
  changes: IServerCredentialsChanges,
): IServerCredentialsUpdateAttributes {
  if (!("oauth" in changes)) return { ...changes };
  if (changes.oauth === null) return { oauth: null };
  const { scopes, ...oauth } = changes.oauth;
  return { oauth: scopes === undefined ? oauth : { ...oauth, scopes: [...scopes] } };
}
