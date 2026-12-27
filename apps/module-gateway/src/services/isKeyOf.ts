/**
 * Whether a value names an own key of an object, such as a search parameter that names one of a set of filters.
 * @param object The object whose keys count.
 * @param value The value to check.
 * @returns `true` when `value` is a string and an own key of `object`.
 */
export function isKeyOf<TObject extends object>(
  object: TObject,
  value: unknown,
): value is Extract<keyof TObject, string> {
  return typeof value === "string" && Object.hasOwn(object, value);
}
