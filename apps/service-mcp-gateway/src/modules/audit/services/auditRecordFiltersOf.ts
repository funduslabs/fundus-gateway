import { createValidationError, parseFilters, rejectUndeclared } from "@funduslabs/server";
import type { z } from "zod";
import { auditDecisions, auditOutcomes, auditReasons } from "../auditConstants.ts";
import type { AuditRecordFilters } from "../interfaces/AuditRecordFilters.ts";
import type { auditRecordFilterQuerySchema } from "../schemas/auditRecordFilterQuerySchema.ts";

/** The filters that take a comma-separated list. */
const LIST_FILTERS = [
  "decision",
  "reason",
  "outcome",
  "virtualServer",
  "server",
  "tool",
  "principal",
] as const;

/**
 * The filters of a validated list or export query: `400` for a list filter
 * without a value, for a decision, reason or outcome the record does not
 * know, and for a range whose end is not after its start.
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
    throw createValidationError({
      issues: empty.map((name) => ({ path: [`filter[${name}]`], message: "Must name at least one value." })),
      location: "query",
    });
  }
  const decisions = filters["decision"] ?? [];
  rejectUndeclared("filter[decision]", decisions, auditDecisions);
  const reasons = filters["reason"] ?? [];
  rejectUndeclared("filter[reason]", reasons, auditReasons);
  const outcomes = filters["outcome"] ?? [];
  rejectUndeclared("filter[outcome]", outcomes, auditOutcomes);
  const from = query["filter[from]"] === undefined ? undefined : new Date(query["filter[from]"]);
  const to = query["filter[to]"] === undefined ? undefined : new Date(query["filter[to]"]);
  if (from !== undefined && to !== undefined && to <= from) {
    throw createValidationError({
      issues: [{ path: ["filter[to]"], message: "Must be after filter[from]." }],
      location: "query",
    });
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
  };
}
