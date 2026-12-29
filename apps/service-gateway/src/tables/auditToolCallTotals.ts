import { sql } from "drizzle-orm";
import { bigint, check, date, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import { gatewaySchema } from "./gatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "./uuidV7IdCheck.ts";

/**
 * The one answer of `countToolCalls` for a tenant and day, kept so that
 * the day is never counted a second time with other people: two answers that
 * differ by one person would tell that person's calls. The totals are `null`
 * when the day was withheld. It holds no user id and no pseudonym. A row goes
 * once its day can no longer be asked for, and with the tenant.
 */
export const auditToolCallTotals = gatewaySchema.table(
  "audit_tool_call_totals",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The counted day, UTC. */
    day: date("day", { mode: "string" }).notNull(),
    /** SHA-256 of the people the totals count, to tell a repeat from another question; `null` when withheld. */
    peopleDigest: text("people_digest"),
    /** The calls that succeeded; `null` when withheld. */
    successful: bigint("successful", { mode: "number" }),
    /** The calls that neither succeeded nor were blocked; `null` when withheld. */
    failed: bigint("failed", { mode: "number" }),
    /** The calls a rule or a person refused; `null` when withheld. */
    blocked: bigint("blocked", { mode: "number" }),
    /** When the day was counted. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("audit_tool_call_totals"),
    unique("audit_tool_call_totals_day").on(table.tenantId, table.day),
    check(
      "audit_tool_call_totals_withheld",
      sql`num_nulls(people_digest, successful, failed, blocked) in (0, 4)`,
    ),
    tenantIsolationPolicy(),
  ],
);
