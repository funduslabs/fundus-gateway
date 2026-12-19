import { createHash, randomBytes } from "node:crypto";

/**
 * A PKCE verifier and its S256 challenge (RFC 7636).
 *
 * @returns A fresh random verifier and its challenge, both base64url.
 */
export function pkce(): { readonly verifier: string; readonly challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}
