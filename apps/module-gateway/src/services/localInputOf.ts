/** Two digits. */
function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * The value of an `<input type="datetime-local">` for a point in time, in the browser's time zone.
 * @param time The point in time (ISO 8601), or `undefined`.
 * @returns The input's value, `""` for none.
 */
export function localInputOf(time: string | undefined): string {
  if (time === undefined) return "";
  const date = new Date(time);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
