import { AUDIT_DECISION_FILTERS } from "../constants/AUDIT_DECISION_FILTERS.ts";
import { auditRanges } from "../constants/auditRanges.ts";
import { DEFAULT_AUDIT_RANGE } from "../constants/DEFAULT_AUDIT_RANGE.ts";
import { CLIENT_LABEL } from "../constants/CLIENT_LABEL.ts";
import { PRINCIPAL } from "../constants/PRINCIPAL.ts";
import type { IAuditRange } from "../interfaces/IAuditRange.ts";
import type { IAuditSearch } from "../interfaces/IAuditSearch.ts";
import { isKeyOf } from "./isKeyOf.ts";
import { isTime } from "./isTime.ts";

/** The id of a resource of the gateway, a UUIDv7. */
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** The ids each parameter may hold; anything else in the URL is ignored. */
const ID_PARAMETERS = {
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
): Partial<Record<keyof typeof ID_PARAMETERS, string>> {
  const ids: Partial<Record<keyof typeof ID_PARAMETERS, string>> = {};
  for (const [name, pattern] of Object.entries(ID_PARAMETERS)) {
    const value = search[name];
    if (isKeyOf(ID_PARAMETERS, name) && typeof value === "string" && pattern.test(value)) ids[name] = value;
  }
  return ids;
}

/**
 * Reads the explorer's state from the URL's search parameters; unknown or malformed values are dropped.
 * @param search The URL's search parameters.
 * @returns The explorer's state.
 */
export function auditSearchOf(search: Readonly<Record<string, unknown>>): IAuditSearch {
  const ids = idsOf(search);
  const decision = AUDIT_DECISION_FILTERS.find((filter) => filter === search["decision"]) ?? "all";
  const from = isTime(search["from"]) ? search["from"] : undefined;
  // A malformed end is kept, so the range is refused rather than silently widened to now.
  const to = typeof search["to"] === "string" && search["to"] !== "" ? search["to"] : undefined;
  const named = search["range"];
  const range: IAuditRange =
    named === "custom" || (named === undefined && from !== undefined)
      ? "custom"
      : isKeyOf(auditRanges, named)
        ? named
        : DEFAULT_AUDIT_RANGE;
  return {
    range,
    ...(range === "custom" && from !== undefined ? { from } : {}),
    ...(range === "custom" && to !== undefined ? { to } : {}),
    decision,
    ...ids,
  };
}
