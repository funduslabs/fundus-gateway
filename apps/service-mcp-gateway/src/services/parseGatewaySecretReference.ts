import { parseSecretReference } from "@fundusstack/secrets";
import type { IGatewaySecretReference } from "../interfaces/IGatewaySecretReference.ts";

/** `azkv://<vault>/<secret>[/<version>]`, the grammar of `@fundusstack/secrets` before 0.11. */
const AZURE_KEY_VAULT_PATTERN =
  /^azkv:\/\/([A-Za-z][A-Za-z0-9-]{1,22}[A-Za-z0-9])\/([A-Za-z0-9-]{1,127})(?:\/([0-9A-Fa-f]{32}))?$/;

/**
 * Parses a secret reference of the gateway: `vault://` with the grammar of
 * `@fundusstack/secrets`, `azkv://` with the one it had before 0.11, which
 * dropped the scheme. Temporary until FUN-220.
 *
 * @param text - The reference as written.
 * @returns The parsed reference, or `undefined` for anything else.
 */
export function parseGatewaySecretReference(text: string): IGatewaySecretReference | undefined {
  if (text.startsWith("vault://")) return parseSecretReference(text);
  const azure = AZURE_KEY_VAULT_PATTERN.exec(text);
  if (azure === null) return undefined;
  const [, vault = "", secret = "", version] = azure;
  if (vault.includes("--")) return undefined;
  return version === undefined
    ? { scheme: "azkv", vault, secret }
    : { scheme: "azkv", vault, secret, version: version.toLowerCase() };
}
