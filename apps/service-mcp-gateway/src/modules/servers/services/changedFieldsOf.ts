import canonicalize from "canonicalize";

/**
 * The top-level members whose value differs between two definitions, by
 * name: present in one only, or with another canonical form (RFC 8785).
 */
export function changedFieldsOf(
  previous: Readonly<Record<string, unknown>>,
  current: Readonly<Record<string, unknown>>,
): string[] {
  const members = new Set([...Object.keys(previous), ...Object.keys(current)]);
  return [...members]
    .filter((member) => canonicalize(previous[member]) !== canonicalize(current[member]))
    .toSorted((left, right) => (left < right ? -1 : left > right ? 1 : 0));
}
