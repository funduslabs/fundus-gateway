import { sql } from "drizzle-orm";
import { check, index, jsonb, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A request to re-identify the person behind a pseudonym: the
 * pseudonym, the audit records it cites and who asks. The reason, the
 * decision and the approver's comment are in its approval request
 * (`approvals_request`, subject `pseudonym`), which `@fundusstack/approvals`
 * decides. The identity itself is stored nowhere.
 */
export const reidentificationsRequest = mcpGatewaySchema.table(
  "reidentifications_request",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The approval request that decides it, UUIDv7. */
    approvalId: text("approval_id").notNull(),
    /** The pseudonym `psn_…` of the cited records. */
    pseudonym: text("pseudonym").notNull(),
    /** The audit records cited, UUIDv7, as the requester listed them. */
    auditRecordIds: jsonb("audit_record_ids").$type<string[]>().notNull(),
    /** The requesting user's id; re-identification is for people only. */
    requesterId: text("requester_id").notNull(),
    /** `requested`, `approved`, `rejected`, `revealed` or `closed`. */
    status: text("status").notNull(),
    /** Why it was closed without a reveal. */
    closeReason: text("close_reason"),
    /** When it was requested. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    /** When it was approved; the reveal window starts then. */
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    /** When the requester revealed the identity. */
    revealedAt: timestamp("revealed_at", { withTimezone: true }),
    /** When it reached a final status. */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("reidentifications_request"),
    uniqueIndex("reidentifications_request_approval").on(table.tenantId, table.approvalId),
    index("reidentifications_request_created").on(table.tenantId, table.createdAt, table.id),
    check(
      "reidentifications_request_status",
      sql`status in ('requested', 'approved', 'rejected', 'revealed', 'closed')`,
    ),
    check(
      "reidentifications_request_close_reason",
      sql`(status = 'closed') = (close_reason is not null) and (close_reason is null or close_reason in ('expired', 'not_revealed', 'subject_erased', 'restored'))`,
    ),
    check(
      "reidentifications_request_closed",
      sql`(status in ('requested', 'approved')) = (closed_at is null)`,
    ),
    tenantIsolationPolicy(),
  ],
);
