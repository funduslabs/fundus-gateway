import { sql } from "drizzle-orm";
import { foreignKey, index, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { auditRecord } from "./auditRecord.ts";

/**
 * The deadline of each `in_flight` audit record (ADR 0002 §8.5, ADR 0022
 * §1): written with the record before the upstream request, deleted with its
 * final state. It holds ids and a time only, so the audit sweeper, which
 * reads every tenant's deadlines (`app.audit_sweeper`, never writing), sees
 * nothing of the records themselves; each stale one is finalised in its
 * tenant's transaction. The deadline is the call's upstream timeout plus
 * `audit.sweeper.grace`, fixed when the call starts, so a changed timeout on
 * another replica sweeps no running call.
 */
export const auditInFlight = mcpGatewaySchema.table(
  "audit_in_flight",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The `in_flight` record, `aud_…`. */
    recordId: text("record_id").notNull(),
    /** When the record counts as lost. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.recordId] }),
    foreignKey({
      columns: [table.tenantId, table.recordId],
      foreignColumns: [auditRecord.tenantId, auditRecord.id],
    }).onDelete("cascade"),
    index("audit_in_flight_expires_at").on(table.expiresAt),
    tenantIsolationPolicy(),
    pgPolicy("audit_sweeper", {
      as: "permissive",
      for: "select",
      using: sql`current_setting('app.audit_sweeper', true) = 'on'`,
    }),
  ],
);
