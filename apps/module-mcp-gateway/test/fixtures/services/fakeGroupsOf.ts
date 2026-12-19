import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";

/**
 * The records per value of `key`, most calls first, the ten with the most kept.
 * @param records The records.
 * @param keyOf The value a record is grouped by; `null` leaves it out.
 * @returns The ten groups kept, and whether there were more.
 */
export function fakeGroupsOf<TKey extends string>(
  records: readonly IAuditRecord[],
  keyOf: (record: IAuditRecord) => TKey | null,
) {
  const groups = new Map<TKey, IAuditRecord[]>();
  for (const record of records) {
    const key = keyOf(record);
    if (key !== null) groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  const sorted = [...groups].toSorted((left, right) => right[1].length - left[1].length);
  return { kept: sorted.slice(0, 10), truncated: sorted.length > 10 };
}
