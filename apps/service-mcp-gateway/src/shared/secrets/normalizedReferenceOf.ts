import { formatSecretReference, parseSecretReference } from "@fundusstack/secrets";

/**
 * A secret reference in its one written form, so two spellings of the
 * same secret compare equal; the text itself when it is no reference.
 */
export function normalizedReferenceOf(reference: string): string {
  const parsed = parseSecretReference(reference);
  return parsed === undefined ? reference : formatSecretReference(parsed);
}
