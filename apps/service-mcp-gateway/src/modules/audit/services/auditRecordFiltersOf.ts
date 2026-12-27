import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { parseFilters, type IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { AUDIT_DECISIONS } from "../constants/AUDIT_DECISIONS.ts";
import { AUDIT_OUTCOMES } from "../constants/AUDIT_OUTCOMES.ts";
import { CONSOLE_LABEL } from "../../../constants/CONSOLE_LABEL.ts";
import { AUDIT_REASONS } from "../../../constants/AUDIT_REASONS.ts";
import type { IAuditRecordFilters } from "../interfaces/IAuditRecordFilters.ts";
import type { auditRecordFilterQuerySchema } from "../schemas/auditRecordFilterQuerySchema.ts";
import { invalidQueryError } from "../errors/invalidQueryError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/** The filters that take a comma-separated list. */
const LIST_FILTERS = [
  "decision",
  "reason",
  "outcome",
  "virtualServer",
  "server",
  "tool",
  "principal",
  "client",
] as const;

/** The label of an MCP client: `Client` and its number. */
const CLIENT_LABEL = /^Client ([1-9]\d{0,8})$/u;

/** The clients of the labels, by number, and the console: `400` for a value that is not a label. */
function clientsOf(
  labels: readonly string[],
): IResult<Pick<IAuditRecordFilters, "clientNumbers" | "isConsoleIncluded">, IRequestError> {
  const numbered = labels.filter((label) => label !== CONSOLE_LABEL);
  const invalid = numbered.filter((label) => !CLIENT_LABEL.test(label));
  if (invalid.length > 0) {
    return err(
      invalidQueryError([
        {
          parameter: "filter[client]",
          detail: "Must name clients by their label, such as Client 2 or Console.",
        },
      ]),
    );
  }
  return ok({
    clientNumbers: numbered.map((label) => Number(CLIENT_LABEL.exec(label)?.[1])),
    isConsoleIncluded: numbered.length < labels.length,
  });
}

/** The filters whose values must be declared, with the values they accept. */
const DECLARED_FILTERS = [
  { name: "decision", allowed: AUDIT_DECISIONS },
  { name: "reason", allowed: AUDIT_REASONS },
  { name: "outcome", allowed: AUDIT_OUTCOMES },
] as const;

/**
 * The values of a parsed filter, none when it was not sent.
 *
 * @param filters - The parsed filters.
 * @param name - The filter's name.
 * @returns Its values.
 */
function valuesOf(filters: Readonly<Record<string, readonly string[]>>, name: string): readonly string[] {
  return filters[name] ?? [];
}

/**
 * Refuses a list filter sent without a value, which would lift itself and
 * widen a list or an export.
 *
 * @param query - The validated query.
 * @param filters - Its parsed filters.
 * @returns Nothing, or the `400` with one error object per empty filter.
 */
function rejectEmpty(
  query: z.output<typeof auditRecordFilterQuerySchema>,
  filters: Readonly<Record<string, readonly string[]>>,
): IResult<void, IRequestError> {
  const empty = LIST_FILTERS.filter(
    (name) => query[`filter[${name}]`] !== undefined && valuesOf(filters, name).length === 0,
  );
  if (empty.length === 0) return ok(undefined);
  return err(
    invalidQueryError(
      empty.map((name) => ({ parameter: `filter[${name}]`, detail: "Must name at least one value." })),
    ),
  );
}

/**
 * Refuses a decision, reason or outcome the record does not know, in that order.
 *
 * @param filters - The parsed filters.
 * @returns Nothing, or the error of the first undeclared value.
 */
function rejectUndeclaredFilters(
  filters: Readonly<Record<string, readonly string[]>>,
): IResult<void, IRequestError> {
  for (const { name, allowed } of DECLARED_FILTERS) {
    const declared = rejectUndeclared(`filter[${name}]`, valuesOf(filters, name), allowed);
    if (!declared.isOk) return declared;
  }
  return ok(undefined);
}

/**
 * The time range of the query: `400` for an end that is not after its start.
 *
 * @param query - The validated query.
 * @returns The start and the end, each only when sent.
 */
function rangeOf(
  query: z.output<typeof auditRecordFilterQuerySchema>,
): IResult<Pick<IAuditRecordFilters, "from" | "to">, IRequestError> {
  const fromValue = query["filter[from]"];
  const toValue = query["filter[to]"];
  const from = fromValue === undefined ? undefined : new Date(fromValue);
  const to = toValue === undefined ? undefined : new Date(toValue);
  if (from !== undefined && to !== undefined && to <= from) {
    return err(invalidQueryError([{ parameter: "filter[to]", detail: "Must be after filter[from]." }]));
  }
  return ok({ ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) });
}

/**
 * The filters of a validated list or export query: `400` for a list filter
 * without a value, for a decision, reason or outcome the record does not
 * know, for a client that is not named by its label, and for a range whose
 * end is not after its start.
 *
 * @param query - The list or export query, already validated against its schema.
 * @returns The parsed filters, or the `invalid_request` error with one error object per offending parameter.
 */
export function auditRecordFiltersOf(
  query: z.output<typeof auditRecordFilterQuerySchema>,
): IResult<IAuditRecordFilters, IRequestError> {
  const filters = parseFilters(query);
  const notEmpty = rejectEmpty(query, filters);
  if (!notEmpty.isOk) return notEmpty;
  const declared = rejectUndeclaredFilters(filters);
  if (!declared.isOk) return declared;
  const range = rangeOf(query);
  if (!range.isOk) return range;
  const clients = clientsOf(valuesOf(filters, "client"));
  if (!clients.isOk) return clients;
  return ok({
    ...range.value,
    decisions: valuesOf(filters, "decision"),
    reasons: valuesOf(filters, "reason"),
    outcomes: valuesOf(filters, "outcome"),
    virtualServerIds: valuesOf(filters, "virtualServer"),
    serverIds: valuesOf(filters, "server"),
    toolIds: valuesOf(filters, "tool"),
    principals: valuesOf(filters, "principal"),
    ...clients.value,
  });
}
