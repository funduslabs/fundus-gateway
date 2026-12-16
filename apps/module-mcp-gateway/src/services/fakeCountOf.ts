import type { AuditRecord } from "@fundusstack/mcp-gateway-sdk";

/**
 * Calls and distinct callers of some records, as the overview counts them.
 * @param records The records.
 * @returns The calls and the people.
 */
export function fakeCountOf(records: readonly AuditRecord[]) {
  return {
    calls: records.length,
    people: new Set(records.map((record) => record.principal)).size,
  };
}
