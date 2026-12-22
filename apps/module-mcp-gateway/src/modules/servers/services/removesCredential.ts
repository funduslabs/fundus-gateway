import type { IServerCredentialsChanges } from "@fundusstack/mcp-gateway-sdk";

/**
 * Whether a change removes the credential (`{ reference: null }`).
 * @param changes The change, if one is sent.
 * @returns Whether it removes the credential.
 */
export function removesCredential(changes: IServerCredentialsChanges | undefined): boolean {
  return changes !== undefined && "reference" in changes && changes.reference === null;
}
