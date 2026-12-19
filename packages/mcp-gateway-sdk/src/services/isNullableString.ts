/**
 * Whether a value is a string or `null`.
 *
 * @param value - Any value of an answer.
 * @returns Whether it is `null` or a string.
 */
export function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}
