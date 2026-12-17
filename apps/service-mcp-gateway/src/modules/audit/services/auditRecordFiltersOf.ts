import { parseFilters, toHttpError } from "@fundusstack/server";
import type { z } from "zod";
import { auditDecisions, auditOutcomes, auditReasons } from "../auditConstants.ts";
import type { AuditRecordFilters } from "../interfaces/AuditRecordFilters.ts";
import type { auditRecordFilterQuerySchema } from "../schemas/auditRecordFilterQuerySchema.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { invalidQueryError } from "../invalidQueryError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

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

/** A client's label: `Client` and its number. */
const CLIENT_LABEL = /^Client ([1-9]\d{0,8})$/u;

/** The numbers of client labels: `400` for a value that is not a label. */
function clientNumbersOf(labels: readonly string[]): number[] {
  const invalid = labels.filter((label) => !CLIENT_LABEL.test(label));
  if (invalid.length > 0) {
    throw toHttpError(
      invalidQueryError([
        { parameter: "filter[client]", detail: "Must name clients by their label, such as Client 2." },
      ]),
    );
  }
  return labels.map((label) => Number(CLIENT_LABEL.exec(label)?.[1]));
}

/**
 * The filters of a validated list or export query: `400` for a list filter
 * without a value, for a decision, reason or outcome the record does not
 * know, for a client that is not named by its label, and for a range whose
 * end is not after its start.
 */
export function auditRecordFiltersOf(
  query: z.output<typeof auditRecordFilterQuerySchema>,
): AuditRecordFilters {
  const filters = parseFilters(query);
  // A filter sent without a value would lift itself and widen a list or an export.
  const empty = LIST_FILTERS.filter(
    (name) => query[`filter[${name}]`] !== undefined && (filters[name] ?? []).length === 0,
  );
  if (empty.length > 0) {
    throw toHttpError(
      invalidQueryError(
        empty.map((name) => ({ parameter: `filter[${name}]`, detail: "Must name at least one value." })),
      ),
    );
  }
  const decisions = filters["decision"] ?? [];
  orHttpError(rejectUndeclared("filter[decision]", decisions, auditDecisions));
  const reasons = filters["reason"] ?? [];
  orHttpError(rejectUndeclared("filter[reason]", reasons, auditReasons));
  const outcomes = filters["outcome"] ?? [];
  orHttpError(rejectUndeclared("filter[outcome]", outcomes, auditOutcomes));
  const from = query["filter[from]"] === undefined ? undefined : new Date(query["filter[from]"]);
  const to = query["filter[to]"] === undefined ? undefined : new Date(query["filter[to]"]);
  if (from !== undefined && to !== undefined && to <= from) {
    throw toHttpError(
      invalidQueryError([{ parameter: "filter[to]", detail: "Must be after filter[from]." }]),
    );
  }
  return {
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    decisions,
    reasons,
    outcomes,
    virtualServerIds: filters["virtualServer"] ?? [],
    serverIds: filters["server"] ?? [],
    toolIds: filters["tool"] ?? [],
    principals: filters["principal"] ?? [],
    clientNumbers: clientNumbersOf(filters["client"] ?? []),
  };
}
