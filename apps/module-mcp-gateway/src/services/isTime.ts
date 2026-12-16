/**
 * Whether a text is a point in time the gateway takes as a filter.
 * @param value The value to check.
 * @returns `true` for an ISO 8601 point in time.
 */
export function isTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/u.test(value) && !Number.isNaN(Date.parse(value));
}
