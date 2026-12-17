import { auditDecisionFilters } from "../constants/auditDecisionFilters.ts";
import { auditRanges } from "../constants/auditRanges.ts";
import { defaultAuditRange } from "../constants/defaultAuditRange.ts";
import { CLIENT_LABEL } from "../constants/CLIENT_LABEL.ts";
import { PRINCIPAL } from "../constants/PRINCIPAL.ts";
import type { AuditRange } from "../interfaces/AuditRange.ts";
import type { AuditSearch } from "../interfaces/AuditSearch.ts";
import { isTime } from "./isTime.ts";

/** The id of a resource of the gateway, a UUIDv7. */
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** The ids each parameter may hold; anything else in the URL is ignored. */
const idParameters = {
  virtualServer: RESOURCE_ID,
  server: RESOURCE_ID,
  tool: RESOURCE_ID,
  principal: PRINCIPAL,
  client: CLIENT_LABEL,
  record: RESOURCE_ID,
} as const;

/** The ids of the URL's search parameters that match their pattern. */
function idsOf(
  search: Readonly<Record<string, unknown>>,
): Partial<Record<keyof typeof idParameters, string>> {
  const ids: Partial<Record<keyof typeof idParameters, string>> = {};
  for (const [name, pattern] of Object.entries(idParameters) as [keyof typeof idParameters, RegExp][]) {
    const value = search[name];
    if (typeof value === "string" && pattern.test(value)) ids[name] = value;
  }
  return ids;
}

/**
 * Reads the explorer's state from the URL's search parameters; unknown or malformed values are dropped.
 * @param search The URL's search parameters.
 * @returns The explorer's state.
 */
export function auditSearchOf(search: Readonly<Record<string, unknown>>): AuditSearch {
  const ids = idsOf(search);
  const decision = auditDecisionFilters.find((filter) => filter === search["decision"]) ?? "all";
  const from = isTime(search["from"]) ? search["from"] : undefined;
  // A malformed end is kept, so the range is refused rather than silently widened to now.
  const to = typeof search["to"] === "string" && search["to"] !== "" ? search["to"] : undefined;
  const named = search["range"];
  const range: AuditRange =
    named === "custom" || (named === undefined && from !== undefined)
      ? "custom"
      : typeof named === "string" && Object.hasOwn(auditRanges, named)
        ? (named as keyof typeof auditRanges)
        : defaultAuditRange;
  return {
    range,
    ...(range === "custom" && from !== undefined ? { from } : {}),
    ...(range === "custom" && to !== undefined ? { to } : {}),
    decision,
    ...ids,
  };
}
