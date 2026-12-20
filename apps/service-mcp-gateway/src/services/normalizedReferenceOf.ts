import { formatGatewaySecretReference } from "./formatGatewaySecretReference.ts";
import { parseGatewaySecretReference } from "./parseGatewaySecretReference.ts";

/**
 * A secret reference in its one written form, so two spellings of the
 * same secret compare equal; the text itself when it is no reference.
 *
 * @param reference - The secret reference as written.
 * @returns The reference formatted from its parsed parts, or the text unchanged.
 */
export function normalizedReferenceOf(reference: string): string {
  const parsed = parseGatewaySecretReference(reference);
  return parsed === undefined ? reference : formatGatewaySecretReference(parsed);
}
