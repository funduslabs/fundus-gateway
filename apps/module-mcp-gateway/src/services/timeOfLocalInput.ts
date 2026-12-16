/**
 * The point in time of an `<input type="datetime-local">` value, `undefined` when empty or invalid.
 * @param value The input's value.
 * @returns The point in time (ISO 8601), or `undefined`.
 */
export function timeOfLocalInput(value: string): string | undefined {
  if (value === "") return undefined;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}
