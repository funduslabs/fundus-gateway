import { and, eq, gte, inArray, lt, lte, or, type SQL } from "drizzle-orm";
import type { IAuditRecordFilters } from "../interfaces/IAuditRecordFilters.ts";
import { SESSION_CLIENT_ID } from "../../../constants/SESSION_CLIENT_ID.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";

/** A condition that the column is one of the values; none filters nothing. */
function anyOf(column: Parameters<typeof inArray>[0], values: readonly (string | number)[]) {
  return values.length > 0 ? inArray(column, [...values]) : undefined;
}

/**
 * The conditions of the filters on the records of the tenant.
 *
 * @param tenantId - The ID of the tenant whose records the conditions select.
 * @param filters - The parsed filters; an empty list or an unset time filters nothing.
 * @returns The conjunction of the tenant condition and every set filter.
 */
export function auditRecordConditionsOf(tenantId: string, filters: IAuditRecordFilters): SQL | undefined {
  return and(
    eq(auditRecord.tenantId, tenantId),
    filters.from === undefined ? undefined : gte(auditRecord.startedAt, filters.from),
    filters.to === undefined ? undefined : lt(auditRecord.startedAt, filters.to),
    filters.finishedBy === undefined
      ? undefined
      : and(eq(auditRecord.state, "final"), lte(auditRecord.finishedAt, filters.finishedBy)),
    anyOf(auditRecord.decision, filters.decisions),
    anyOf(auditRecord.reason, filters.reasons),
    anyOf(auditRecord.outcome, filters.outcomes),
    anyOf(auditRecord.virtualServerId, filters.virtualServerIds),
    anyOf(auditRecord.serverId, filters.serverIds),
    filters.toolIds.length > 0
      ? and(eq(auditRecord.itemType, "tool"), anyOf(auditRecord.itemId, filters.toolIds))
      : undefined,
    anyOf(auditRecord.principal, filters.principals),
    // `or` leaves out what was not asked for; without either it filters nothing.
    or(
      anyOf(auditRecord.clientNumber, filters.clientNumbers),
      filters.isConsoleIncluded ? eq(auditRecord.clientId, SESSION_CLIENT_ID) : undefined,
    ),
  );
}
