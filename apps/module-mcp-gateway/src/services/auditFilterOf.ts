import type { IAuditRecord, IAuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";
import { auditRanges } from "../constants/auditRanges.ts";
import type { AuditSearch } from "../interfaces/AuditSearch.ts";
import { rangeProblemOf } from "./rangeProblemOf.ts";

/** A filter list of one value, or none. */
function listOf(value: string | undefined): string[] | undefined {
  return value === undefined ? undefined : [value];
}

/**
 * The gateway's filter of the explorer's state, with a range from `now`
 * back by the length of a range of `auditRanges`; `undefined` while the range is
 * not readable (`rangeProblemOf`). Every filter has a start, which an
 * export requires.
 * @param search The explorer's state.
 * @param now The current time, in epoch milliseconds.
 * @returns The filter, or `undefined`.
 */
export function auditFilterOf(
  search: AuditSearch,
  now: number,
): (IAuditRecordFilter & { readonly from: string }) | undefined {
  if (rangeProblemOf(search) !== undefined) return undefined;
  const from =
    search.range === "custom"
      ? new Date(search.from!).toISOString()
      : new Date(now - auditRanges[search.range]).toISOString();
  const filter: IAuditRecordFilter & { from: string } = { from };
  const entries = {
    // A preset ends at `now` too, so the list and an export hold exactly the range its label names.
    to:
      search.range !== "custom"
        ? new Date(now).toISOString()
        : search.to === undefined
          ? undefined
          : new Date(search.to).toISOString(),
    decision: search.decision === "all" ? undefined : ([search.decision] as IAuditRecord["decision"][]),
    virtualServer: listOf(search.virtualServer),
    server: listOf(search.server),
    tool: listOf(search.tool),
    principal: listOf(search.principal),
    client: listOf(search.client),
  };
  return Object.assign(
    filter,
    Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined)),
  );
}
