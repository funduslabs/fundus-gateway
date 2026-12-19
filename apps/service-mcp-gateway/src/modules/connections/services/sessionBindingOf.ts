import { createHash } from "node:crypto";

/**
 * The value an authorization's `state` is bound to besides the person: the product JWT carries no browser session, so it is the
 * tenant, the principal and the server, which the callback's path and
 * caller give again.
 *
 * @param input - The tenant's ID, the person's ID and the server's ID.
 * @returns The base64url SHA-256 hash of the three IDs.
 */
export function sessionBindingOf(input: {
  readonly tenantId: string;
  readonly principalId: string;
  readonly serverId: string;
}): string {
  return createHash("sha256")
    .update(`${input.tenantId}\n${input.principalId}\n${input.serverId}`)
    .digest("base64url");
}
