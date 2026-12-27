import { sql } from "drizzle-orm";
import { check, index, jsonb, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { IApprovalDecision, IApprovalPolicy } from "@fundusstack/server-sdk/approvals";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import type { IApprovalSnapshot } from "../interfaces/IApprovalSnapshot.ts";
import type { IDefinitionFinding } from "../interfaces/IDefinitionFinding.ts";
import { uuidV7IdCheck } from "./uuidV7IdCheck.ts";

/**
 * An approval request of `@fundusstack/server-sdk/approvals`: a subject of
 * the gateway, who asked and why, the policy it follows and every decision.
 * It stays after its subject is removed, as the record of who decided what.
 * Requests about a pseudonym belong to a re-identification
 * and are read only through it, never through `/v1/approvals`.
 */
export const approvalsRequest = mcpGatewaySchema.table(
  "approvals_request",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The type of the resource to approve: `servers`, `tools` or `pseudonym` (a re-identification). */
    subjectType: text("subject_type").notNull(),
    /** The id of the resource to approve. */
    subjectId: text("subject_id").notNull(),
    /** `pending` until it is decided or withdrawn. */
    status: text("status").notNull(),
    /** `user` or `service_account` that asked, or `system` for a definition the gateway's check found. */
    requesterType: text("requester_type").notNull(),
    /** The requesting principal's id. */
    requesterId: text("requester_id").notNull(),
    /**
     * `user` or `service_account` whose server or change it is and who may not decide it; `null` without the rule that
     * asks for a second person.
     */
    authorType: text("author_type"),
    /** Their id. */
    authorId: text("author_id"),
    /** Why the approval is asked for. */
    reason: text("reason").notNull(),
    /** The rules the request follows, fixed when it was created. */
    policy: jsonb("policy").$type<IApprovalPolicy>().notNull(),
    /** The decisions so far, oldest first. */
    decisions: jsonb("decisions").$type<IApprovalDecision[]>().notNull(),
    /** What is approved, as it was when the request was created. */
    snapshot: jsonb("snapshot").$type<IApprovalSnapshot>().notNull(),
    /** What the approver should look at twice. */
    warnings: jsonb("warnings").$type<string[]>().notNull(),
    /** The suspicious passages of the definitions to approve; `null` in requests opened before they were checked. */
    findings: jsonb("findings").$type<IDefinitionFinding[]>(),
    /** When the request was created. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    /** When a pending request expires; `null` for requests that wait until decided. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** When the request reached a final status. */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    /** Who closed it: the approver, the rejecter or whoever withdrew it. */
    closedByType: text("closed_by_type"),
    /** Their id. */
    closedById: text("closed_by_id"),
    /** Why the request was withdrawn. */
    withdrawalReason: text("withdrawal_reason"),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("approvals_request"),
    // One open request per subject: a new definition withdraws the open one first.
    uniqueIndex("approvals_request_open")
      .on(table.tenantId, table.subjectType, table.subjectId)
      .where(sql`status = 'pending'`),
    index("approvals_request_created").on(table.tenantId, table.createdAt, table.id),
    check("approvals_request_subject_type", sql`subject_type in ('servers', 'tools', 'pseudonym')`),
    check(
      "approvals_request_status",
      sql`status in ('pending', 'approved', 'rejected', 'withdrawn', 'expired')`,
    ),
    check("approvals_request_requester_type", sql`requester_type in ('user', 'service_account', 'system')`),
    check("approvals_request_author", sql`(author_type is null) = (author_id is null)`),
    check("approvals_request_closed", sql`(status = 'pending') = (closed_at is null)`),
    tenantIsolationPolicy(),
  ],
);
