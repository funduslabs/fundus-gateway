import type { IServerCredentialsChanges } from "@fundusstack/mcp-gateway-sdk";
import type { IServerOAuth } from "../interfaces/IServerOAuth.ts";

/**
 * The change that removes a pre-registered OAuth client and keeps the
 * issuer and the scopes, which a catalog template may have set.
 * @param oauth The OAuth configuration as read.
 * @returns The change.
 */
export function oauthClientRemovalOf({ issuer, scopes }: IServerOAuth): IServerCredentialsChanges {
  if (issuer === null && scopes === null) return { oauth: null };
  return { oauth: { ...(issuer === null ? {} : { issuer }), ...(scopes === null ? {} : { scopes }) } };
}
