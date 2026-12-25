import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "./uuidV7IdCheck.ts";

/**
 * The audit record of one call: who as a
 * pseudonym or service account, through which client, on which virtual
 * server, server and item, the decision and why, and how the call ended;
 * never arguments, results or a user id. `in_flight` while an upstream
 * request runs, `final` once the call ended; a call emits no event. A field unknown
 * when the call was refused is `null`. An `in_flight` record has its
 * deadline in `audit_in_flight`, where the sweeper finds it.
 */
export const auditRecord = mcpGatewaySchema.table(
  "audit_record",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** `in_flight` or `final`; `awaiting_input` comes with multi-round requests. */
    state: text("state").notNull(),
    /** When the gateway accepted the request. */
    startedAt: timestamp("started_at", { withTimezone: true, precision: 3 }).notNull(),
    /** When the row reached its final state. */
    finishedAt: timestamp("finished_at", { withTimezone: true, precision: 3 }),
    /** `user` or `service_account`. */
    principalType: text("principal_type").notNull(),
    /** A user's pseudonym `psn_…`, never the user id; a service account's id. */
    principal: text("principal").notNull(),
    /** The OAuth application that acts for the principal, or `platform` for a call from the console; `null` without either. Not shown by the audit API. */
    clientId: text("client_id"),
    /** The client's number in `audit_client`, which the audit API shows as "Client <number>"; `null` for the console and without a client. */
    clientNumber: integer("client_number"),
    /** The application's registered name; `null` until the platform reports names. Never shown by the audit API. */
    clientName: text("client_name"),
    /** The virtual server of the route. */
    virtualServerId: text("virtual_server_id").notNull(),
    /** The upstream server of the item. */
    serverId: text("server_id"),
    /** `tools/call`, `prompts/get`, `resources/read` or `completion/complete`. */
    method: text("method").notNull(),
    /** `tool`, `prompt` or `resource`. */
    itemType: text("item_type").notNull(),
    /** The tool or prompt id. */
    itemId: text("item_id"),
    /** The exposed name (`jira__create_issue`). */
    exposedName: text("exposed_name"),
    /** The upstream name of the tool or prompt. */
    upstreamName: text("upstream_name"),
    /** The pinned definition hash the call was served under. */
    definitionHash: text("definition_hash"),
    /** `allowed`, `denied` or `observed`. */
    decision: text("decision").notNull(),
    /** Why: `granted` or the refusal. */
    reason: text("reason").notNull(),
    /** The per-object permission evaluated, e.g. `mcp_gateway/tool#call`. */
    permission: text("permission"),
    /** How the target system was reached: `personal`, `shared` or `none`. */
    credentialKind: text("credential_kind"),
    /** How the call ended; `null` while in flight. */
    outcome: text("outcome"),
    /** The JSON-RPC code returned to the client; an upstream server's may be any safe integer. */
    errorCode: bigint("error_code", { mode: "number" }),
    /** Whether the error or an `isError` result came from the upstream server. */
    isUpstreamError: boolean("upstream_error").notNull().default(false),
    /** Rounds of the call. */
    rounds: integer("rounds").notNull().default(1),
    /** Per input request: type, elicitation mode and disposition; never its fields. */
    inputRequests: jsonb("input_requests").notNull().default([]),
    /** Wall time from `startedAt` to `finishedAt`. */
    durationMs: integer("duration_ms"),
    /** Time spent waiting for the upstream server. */
    upstreamDurationMs: integer("upstream_duration_ms"),
    /** Size of the client's request body. */
    requestBytes: integer("request_bytes").notNull(),
    /** Size of the upstream response. */
    responseBytes: integer("response_bytes"),
    /** W3C trace id of the request, for operators; not shown by the audit API. */
    traceId: text("trace_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("audit_record"),
    index("audit_record_started_at").on(table.tenantId, table.startedAt),
    // The would-be denials of observe mode, counted over a time range.
    index("audit_record_observed")
      .on(table.tenantId, table.startedAt)
      .where(sql`decision = 'observed'`),
    // The denied calls, counted over a time range for the console's overview.
    index("audit_record_denials")
      .on(table.tenantId, table.startedAt)
      .where(sql`decision = 'denied'`),
    check("audit_record_state", sql`state in ('in_flight', 'final')`),
    check("audit_record_principal_type", sql`principal_type in ('user', 'service_account')`),
    check(
      "audit_record_method",
      sql`method in ('tools/call', 'prompts/get', 'resources/read', 'completion/complete')`,
    ),
    check("audit_record_item_type", sql`item_type in ('tool', 'prompt', 'resource')`),
    check("audit_record_decision", sql`decision in ('allowed', 'denied', 'observed')`),
    check(
      "audit_record_reason",
      sql`reason in ('granted', 'permission_missing', 'awaiting_approval', 'stopped', 'server_unchecked', 'connection_missing', 'invalid_request', 'input_refused')`,
    ),
    check("audit_record_credential_kind", sql`credential_kind in ('personal', 'shared', 'none')`),
    check(
      "audit_record_outcome",
      sql`outcome in ('succeeded', 'failed', 'denied', 'timed_out', 'cancelled', 'abandoned', 'unknown')`,
    ),
    check("audit_record_final", sql`(state = 'final') = (outcome is not null and finished_at is not null)`),
    check("audit_record_denied", sql`(decision = 'denied') = (outcome = 'denied')`),
    tenantIsolationPolicy(),
  ],
);
