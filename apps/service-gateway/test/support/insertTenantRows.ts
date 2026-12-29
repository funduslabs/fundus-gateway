import { createPseudonym } from "@fundusstack/server-sdk/pseudonymization";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import { randomUUID } from "node:crypto";
import { randomResourceId } from "./randomResourceId.ts";

/** The SQL of one row: values as the driver binds them. */
type Row = Readonly<Record<string, unknown>>;

/**
 * Puts one row of a tenant into every tenant table of the gateway but the
 * outbox and the handled deliveries, as the superuser, for the deletion
 * feature of the contract suite. The rows hang together like the gateway's
 * own (a server with a tool, its grant, virtual server, kill switch,
 * connection, approval and re-identification), and nothing in them is due
 * for the background workers, so their counts stay as they are until the
 * deletion: the definition check, re-identification deadline, in-flight
 * call and authorization lie in the future, and the connection names
 * another URL than its server, so the purge does not call its target. The
 * purge record is one whose lease ran out, as a delivery that crashed
 * leaves it: the next delivery takes it over.
 */
export async function insertTenantRows(url: string, tenantId: string): Promise<void> {
  const userId = randomResourceId();
  const serverId = randomResourceId();
  const toolId = randomResourceId();
  const virtualServerId = randomResourceId();
  const auditRecordId = randomResourceId();
  const approvalId = randomResourceId();
  const reidentificationId = randomResourceId();
  const pseudonym = createPseudonym();
  const serverUrl = "https://contract.invalid/mcp";
  const inOneHour = new Date(Date.now() + 60 * 60_000);
  const inOneDay = new Date(Date.now() + 24 * 60 * 60_000);
  const rows = (sql: (value: unknown) => unknown): readonly (readonly [string, Row])[] => [
    ["gateway_tenant", { tenant_id: tenantId, id: tenantId }],
    [
      "settings_change",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        setting: "isSecondApproverRequired",
        previous_value: false,
        new_value: true,
        changed_by_type: "user",
        changed_by_id: userId,
      },
    ],
    [
      "tours_tour",
      { tenant_id: tenantId, user_id: userId, status: "left", focus: "general", step: "call", call: "none" },
    ],
    [
      "servers_server",
      {
        tenant_id: tenantId,
        id: serverId,
        name: "Contract",
        url: serverUrl,
        prefix: "contract",
        owner_type: "user",
        owner_id: userId,
        credential_mode: "none",
        status: "approved",
        registered_by_type: "user",
        registered_by_id: userId,
      },
    ],
    [
      "servers_tool",
      {
        tenant_id: tenantId,
        id: toolId,
        server_id: serverId,
        name: "search",
        exposed_name: "contract__search",
        definition: sql({ name: "search", inputSchema: { type: "object" } }),
        definition_hash: "0".repeat(64),
        status: "pending_approval",
      },
    ],
    ["servers_definition_check", { tenant_id: tenantId, server_id: serverId, due_at: inOneDay }],
    [
      "permissions_grant",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        server_id: serverId,
        access: "tools",
        subject_type: "user",
        subject_id: userId,
        include_subteams: false,
        granted_by_type: "user",
        granted_by_id: userId,
      },
    ],
    [
      "virtual_servers_server",
      { tenant_id: tenantId, id: virtualServerId, name: "Contract", slug: "contract" },
    ],
    [
      "virtual_servers_tool",
      {
        tenant_id: tenantId,
        virtual_server_id: virtualServerId,
        tool_id: toolId,
        server_id: serverId,
        name: "search",
        exposed_name: "contract__search",
      },
    ],
    [
      "kill_switches_switch",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        scope: "server",
        server_id: serverId,
        reason: "Contract",
        triggered_by_type: "user",
        triggered_by_id: userId,
      },
    ],
    [
      "audit_record",
      {
        tenant_id: tenantId,
        id: auditRecordId,
        state: "in_flight",
        started_at: new Date(),
        principal_type: "user",
        principal: pseudonym,
        virtual_server_id: virtualServerId,
        server_id: serverId,
        method: "tools/call",
        item_type: "tool",
        item_id: toolId,
        decision: "allowed",
        reason: "granted",
        request_bytes: 64,
        trace_id: "0".repeat(32),
      },
    ],
    ["audit_in_flight", { tenant_id: tenantId, record_id: auditRecordId, expires_at: inOneHour }],
    ["audit_client", { tenant_id: tenantId, client_id: "contract", number: 1 }],
    [
      "audit_pseudonym_mapping",
      { tenant_id: tenantId, pseudonym, subject: userId, lookup: randomUUID(), key_version: 1 },
    ],
    ["audit_pseudonym_reidentification", { tenant_id: tenantId, approval_id: approvalId }],
    ["audit_pseudonym_tenant_key", { tenant_id: tenantId, version: 1, ciphertext: "contract" }],
    [
      "approvals_request",
      {
        tenant_id: tenantId,
        id: approvalId,
        subject_type: "pseudonym",
        subject_id: pseudonym,
        status: "pending",
        requester_type: "user",
        requester_id: userId,
        reason: "Contract",
        policy: sql({}),
        decisions: sql([]),
        snapshot: sql({}),
        warnings: sql([]),
        created_at: new Date(),
      },
    ],
    [
      "reidentifications_request",
      {
        tenant_id: tenantId,
        id: reidentificationId,
        approval_id: approvalId,
        pseudonym,
        audit_record_ids: sql([auditRecordId]),
        requester_id: userId,
        status: "requested",
        created_at: new Date(),
      },
    ],
    [
      "reidentifications_deadline",
      {
        tenant_id: tenantId,
        reidentification_id: reidentificationId,
        due_at: inOneDay,
        opened_at: new Date(),
      },
    ],
    [
      "connections_target",
      {
        tenant_id: tenantId,
        server_id: serverId,
        server_url: serverUrl,
        redirect_uri: "https://contract.invalid/callback",
        target: sql({}),
        client: sql({}),
      },
    ],
    [
      "connections_authorization",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        state_id: randomUUID(),
        principal_id: userId,
        server_id: serverId,
        server_url: serverUrl,
        expires_at: inOneHour,
      },
    ],
    [
      "connections_connection",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        principal_id: userId,
        server_id: serverId,
        server_url: "https://contract.invalid/earlier",
        issuer: "https://contract.invalid",
        client_id: "contract",
        access_token: "contract",
      },
    ],
    [
      "lifecycle_tenant_state",
      {
        tenant_id: tenantId,
        id: tenantId,
        tenant_status: "active",
        tenant_status_at: new Date(),
        product_enabled: true,
        product_enabled_at: new Date(),
      },
    ],
    [
      "audit_tool_call_totals",
      {
        tenant_id: tenantId,
        id: randomResourceId(),
        day: "2026-01-01",
        people_digest: "contract",
        successful: 5,
        failed: 0,
        blocked: 0,
      },
    ],
    [
      "secrets_data_key",
      { tenant_id: tenantId, version: 1, wrapped_key: "contract", created_at: new Date() },
    ],
    [
      "tenant_purge",
      {
        tenant_id: tenantId,
        id: tenantId,
        data_retained_until: new Date(),
        lease_token: "crashed",
        leased_until: new Date(Date.now() - 60_000),
      },
    ],
  ];
  await useDatabase(url, async (sql) => {
    for (const [table, row] of rows((value) => sql.json(value as never))) {
      await sql`insert into ${sql(`gateway.${table}`)} ${sql(row as Record<string, unknown>)}`;
    }
  });
}
