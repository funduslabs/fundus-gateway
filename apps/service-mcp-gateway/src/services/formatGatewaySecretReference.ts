import { formatSecretReference } from "@fundusstack/secrets";
import type { IGatewaySecretReference } from "../interfaces/IGatewaySecretReference.ts";

/**
 * Writes a secret reference of the gateway as text, the inverse of
 * `parseGatewaySecretReference`. Temporary until FUN-220.
 *
 * @param reference - The parsed reference.
 * @returns Its one written form.
 */
export function formatGatewaySecretReference(reference: IGatewaySecretReference): string {
  if (reference.scheme === "vault") return formatSecretReference(reference);
  const version = reference.version === undefined ? "" : `/${reference.version}`;
  return `azkv://${reference.vault}/${reference.secret}${version}`;
}
