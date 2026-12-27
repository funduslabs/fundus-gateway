/**
 * Whether a value is an object, an array included, so that its members can be
 * read by name; a type guard in place of a cast on the call path, where a
 * parse would cost more than this check.
 * @param value Any value, typically one parsed from JSON.
 * @returns `true` for every non-`null` object.
 */
export function isObjectRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}
