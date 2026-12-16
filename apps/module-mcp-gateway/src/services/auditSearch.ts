import type { AuditRecord, AuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";

/** The time ranges the explorer offers, each ending now, with their length. */
export const auditRanges = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
} as const;

/** A range of `auditRanges`, or `custom` with its own start and end. */
export type AuditRange = keyof typeof auditRanges | "custom";

/** The decision filters of the explorer; `all` filters nothing. */
export const auditDecisionFilters = ["all", "denied", "observed", "allowed"] as const;

export type AuditDecisionFilter = (typeof auditDecisionFilters)[number];

/**
 * What the explorer shows, as its URL says it: the range, the filters and
 * the record whose details are open. Links into the explorer (the would-be
 * denials of the access screens) set the same parameters.
 */
export interface AuditSearch {
  readonly range: AuditRange;
  /** The start of a custom range (ISO 8601). */
  readonly from?: string;
  /** The end of a custom range (ISO 8601), exclusive. */
  readonly to?: string;
  readonly decision: AuditDecisionFilter;
  readonly virtualServer?: string;
  readonly server?: string;
  readonly tool?: string;
  /** A pseudonym `psn_…` or a service account id, a UUID. */
  readonly principal?: string;
  /** The record whose details are open. */
  readonly record?: string;
}

/** The ranges when the URL names none: the day before now. */
const defaultAuditRange = "24h" satisfies AuditRange;

/** The id of a resource of the gateway, a UUIDv7. */
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** A pseudonym or a service account id of the platform, as the audit log names a caller. */
export const PRINCIPAL =
  /^(?:psn_[0-9A-Za-z]{1,64}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/u;

/** The ids each parameter may hold; anything else in the URL is ignored. */
const idParameters = {
  virtualServer: RESOURCE_ID,
  server: RESOURCE_ID,
  tool: RESOURCE_ID,
  principal: PRINCIPAL,
  record: RESOURCE_ID,
} as const;

/** A filter list of one value, or none. */
function listOf(value: string | undefined): string[] | undefined {
  return value === undefined ? undefined : [value];
}

/** Two digits. */
function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Whether a text is a point in time the gateway takes as a filter. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/u.test(value) && !Number.isNaN(Date.parse(value));
}

/** Reads the explorer's state from the URL's search parameters; unknown or malformed values are dropped. */
export function auditSearchOf(search: Readonly<Record<string, unknown>>): AuditSearch {
  const ids: Partial<Record<keyof typeof idParameters, string>> = {};
  for (const [name, pattern] of Object.entries(idParameters) as [keyof typeof idParameters, RegExp][]) {
    const value = search[name];
    if (typeof value === "string" && pattern.test(value)) ids[name] = value;
  }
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

/** The search parameters of the explorer's state, without defaults, for links and navigation. */
export function searchParamsOf(search: AuditSearch): Record<string, string> {
  const { range, decision, ...rest } = search;
  return {
    ...(range === defaultAuditRange ? {} : { range }),
    ...(decision === "all" ? {} : { decision }),
    ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)),
  };
}

/** Why a custom range cannot be read: no start, a malformed end, or an end not after its start. */
export type AuditRangeProblem = "fromMissing" | "toInvalid" | "toBeforeFrom";

/** What is wrong with the range, or `undefined`. */
export function rangeProblemOf(search: AuditSearch): AuditRangeProblem | undefined {
  if (search.range !== "custom") return undefined;
  if (search.from === undefined) return "fromMissing";
  if (search.to === undefined) return undefined;
  if (!isTime(search.to)) return "toInvalid";
  if (Date.parse(search.to) <= Date.parse(search.from)) return "toBeforeFrom";
  return undefined;
}

/**
 * The gateway's filter of the explorer's state, with a range from `now`
 * back by the length of a range of `auditRanges`; `undefined` while the range is
 * not readable (`rangeProblemOf`). Every filter has a start, which an
 * export requires.
 */
export function auditFilterOf(
  search: AuditSearch,
  now: number,
): (AuditRecordFilter & { readonly from: string }) | undefined {
  if (rangeProblemOf(search) !== undefined) return undefined;
  const from =
    search.range === "custom"
      ? new Date(search.from!).toISOString()
      : new Date(now - auditRanges[search.range]).toISOString();
  const filter: AuditRecordFilter & { from: string } = { from };
  const entries = {
    // A preset ends at `now` too, so the list and an export hold exactly the range its label names.
    to:
      search.range !== "custom"
        ? new Date(now).toISOString()
        : search.to === undefined
          ? undefined
          : new Date(search.to).toISOString(),
    decision: search.decision === "all" ? undefined : ([search.decision] as AuditRecord["decision"][]),
    virtualServer: listOf(search.virtualServer),
    server: listOf(search.server),
    tool: listOf(search.tool),
    principal: listOf(search.principal),
  };
  return Object.assign(
    filter,
    Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined)),
  );
}

/** Whether the state filters anything besides the range. */
export function isFiltered(search: AuditSearch): boolean {
  return (
    search.decision !== "all" ||
    [search.virtualServer, search.server, search.tool, search.principal].some((value) => value !== undefined)
  );
}

/** The value of an `<input type="datetime-local">` for a point in time, in the browser's time zone. */
export function localInputOf(time: string | undefined): string {
  if (time === undefined) return "";
  const date = new Date(time);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The point in time of an `<input type="datetime-local">` value, `undefined` when empty or invalid. */
export function timeOfLocalInput(value: string): string | undefined {
  if (value === "") return undefined;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}
