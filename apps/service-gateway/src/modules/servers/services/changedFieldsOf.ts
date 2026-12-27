import canonicalize from "canonicalize";

/**
 * The top-level members whose value differs between two definitions, by
 * name: present in one only, or with another canonical form (RFC 8785).
 *
 * @param previous - The definition before the change; empty for a new tool.
 * @param current - The definition after the change.
 * @returns The names of the differing members, sorted by code unit; empty when none differs.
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
