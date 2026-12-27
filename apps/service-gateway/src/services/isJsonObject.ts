/**
 * Whether a value is a plain JSON object.
 *
 * @param value - Any parsed JSON value.
 * @returns Whether it is an object, neither `null` nor an array.
 */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
