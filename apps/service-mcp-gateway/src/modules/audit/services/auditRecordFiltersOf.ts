import { err, type IResult, ok } from "@fundusstack/core";
import { parseFilters, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { auditDecisions } from "../constants/auditDecisions.ts";
import { auditOutcomes } from "../constants/auditOutcomes.ts";
import { auditReasons } from "../../../constants/auditReasons.ts";
import type { AuditRecordFilters } from "../interfaces/AuditRecordFilters.ts";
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

/** A client's label: `Client` and its number. */
const CLIENT_LABEL = /^Client ([1-9]\d{0,8})$/u;

/** The numbers of client labels: `400` for a value that is not a label. */
function clientNumbersOf(labels: readonly string[]): IResult<number[], RequestError> {
  const invalid = labels.filter((label) => !CLIENT_LABEL.test(label));
  if (invalid.length > 0) {
    return err(
      invalidQueryError([
        { parameter: "filter[client]", detail: "Must name clients by their label, such as Client 2." },
      ]),
    );
  }
  return ok(labels.map((label) => Number(CLIENT_LABEL.exec(label)?.[1])));
}

/**
 * The filters of a validated list or export query: `400` for a list filter
 * without a value, for a decision, reason or outcome the record does not
 * know, for a client that is not named by its label, and for a range whose
 * end is not after its start.
 */
export function auditRecordFiltersOf(
  query: z.output<typeof auditRecordFilterQuerySchema>,
): IResult<AuditRecordFilters, RequestError> {
  const filters = parseFilters(query);
  // A filter sent without a value would lift itself and widen a list or an export.
  const empty = LIST_FILTERS.filter(
    (name) => query[`filter[${name}]`] !== undefined && (filters[name] ?? []).length === 0,
  );
  if (empty.length > 0) {
    return err(
      invalidQueryError(
        empty.map((name) => ({ parameter: `filter[${name}]`, detail: "Must name at least one value." })),
      ),
    );
  }
  const decisions = filters["decision"] ?? [];
  const decisionsDeclared = rejectUndeclared("filter[decision]", decisions, auditDecisions);
  if (!decisionsDeclared.isOk) return decisionsDeclared;
  const reasons = filters["reason"] ?? [];
  const reasonsDeclared = rejectUndeclared("filter[reason]", reasons, auditReasons);
  if (!reasonsDeclared.isOk) return reasonsDeclared;
  const outcomes = filters["outcome"] ?? [];
  const outcomesDeclared = rejectUndeclared("filter[outcome]", outcomes, auditOutcomes);
  if (!outcomesDeclared.isOk) return outcomesDeclared;
  const from = query["filter[from]"] === undefined ? undefined : new Date(query["filter[from]"]);
  const to = query["filter[to]"] === undefined ? undefined : new Date(query["filter[to]"]);
  if (from !== undefined && to !== undefined && to <= from) {
    return err(invalidQueryError([{ parameter: "filter[to]", detail: "Must be after filter[from]." }]));
  }
  const clientNumbers = clientNumbersOf(filters["client"] ?? []);
  if (!clientNumbers.isOk) return clientNumbers;
  return ok({
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    decisions,
    reasons,
    outcomes,
    virtualServerIds: filters["virtualServer"] ?? [],
    serverIds: filters["server"] ?? [],
    toolIds: filters["tool"] ?? [],
    principals: filters["principal"] ?? [],
    clientNumbers: clientNumbers.value,
  });
}
