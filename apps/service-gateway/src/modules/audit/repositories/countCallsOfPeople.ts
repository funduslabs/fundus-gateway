import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import type { ICountToolCallsArgs } from "../interfaces/ICountToolCallsArgs.ts";
import type { IToolCallCounts } from "../interfaces/IToolCallCounts.ts";

/**
 * Counts the ended tool calls that the people started on the day, on the
 * index `audit_record_started_at`. Only records of people match: service
 * accounts have no pseudonym and are left out by their type as well.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The day and the pseudonyms of the people to count.
 * @returns The calls by result, how many people made them and the most of one person.
 */
export async function countCallsOfPeople(
  transaction: ITenantTransaction,
  input: ICountToolCallsArgs,
): Promise<IToolCallCounts> {
  const { database, tenantId } = transaction;
  const start = sql`${input.day}::date::timestamp at time zone 'UTC'`;
  const end = sql`(${input.day}::date + 1)::timestamp at time zone 'UTC'`;
  const people = await database
    .select({
      calls: count(),
      successful: sql<number>`count(*) filter (where ${auditRecord.outcome} = 'succeeded')`.mapWith(Number),
      blocked: sql<number>`count(*) filter (where ${auditRecord.outcome} = 'denied')`.mapWith(Number),
    })
    .from(auditRecord)
    .where(
      and(
        eq(auditRecord.tenantId, tenantId),
        gte(auditRecord.startedAt, start),
        lt(auditRecord.startedAt, end),
        eq(auditRecord.state, "final"),
        eq(auditRecord.method, "tools/call"),
        eq(auditRecord.principalType, "user"),
        inArray(auditRecord.principal, [...input.pseudonyms]),
      ),
    )
    .groupBy(auditRecord.principal);
  const totals = { successful: 0, failed: 0, blocked: 0, people: people.length, mostOfOnePerson: 0 };
  for (const { calls, successful, blocked } of people) {
    totals.successful += successful;
    totals.blocked += blocked;
    totals.failed += calls - successful - blocked;
    totals.mostOfOnePerson = Math.max(totals.mostOfOnePerson, calls);
  }
  return totals;
}
