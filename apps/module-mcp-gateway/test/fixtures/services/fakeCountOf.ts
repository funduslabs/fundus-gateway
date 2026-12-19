import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";

/**
 * Calls and distinct callers of some records, as the overview counts them.
 * @param records The records.
 * @returns The calls and the people.
 */
export function fakeCountOf(records: readonly IAuditRecord[]) {
  return {
    calls: records.length,
    people: new Set(records.map((record) => record.principal)).size,
  };
}
