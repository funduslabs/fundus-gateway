/**
 * Whether a value is a JSON object: not `null` and not an array.
 *
 * @param value - Any value of an answer.
 * @returns Whether its members can be read by name.
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
