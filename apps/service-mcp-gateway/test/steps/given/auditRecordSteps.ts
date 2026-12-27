import { createPseudonym } from "@fundusstack/server-sdk/pseudonymization";
import { Given } from "@cucumber/cucumber";

import { interpolate } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { randomResourceId } from "../../support/randomResourceId.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** The columns a scenario may set, by their names in the audit record. */
const COLUMNS: Readonly<Record<string, string>> = {
  startedAt: "started_at",
  finishedAt: "finished_at",
  principalType: "principal_type",
  principal: "principal",
  clientId: "client_id",
  clientNumber: "client_number",
  clientName: "client_name",
  virtualServerId: "virtual_server_id",
  serverId: "server_id",
  method: "method",
  itemType: "item_type",
  itemId: "item_id",
  exposedName: "exposed_name",
  upstreamName: "upstream_name",
  definitionHash: "definition_hash",
  decision: "decision",
  reason: "reason",
  permission: "permission",
  credentialKind: "credential_kind",
  outcome: "outcome",
  errorCode: "error_code",
  isUpstreamError: "upstream_error",
  durationMs: "duration_ms",
  requestBytes: "request_bytes",
  responseBytes: "response_bytes",
  traceId: "trace_id",
};

Given(
  "the audit log of {string} holds the record {string} with:",
  async function (this: GatewayWorld, name: string, key: string, fields: string) {
    // A final record as the call path writes it, so a scenario sets only what it filters by.
    const tenantId = requireOrganization(this, name).tenantId;
    const given = JSON.parse(interpolate(fields, this.values)) as Record<string, unknown>;
    const givenStart = given["startedAt"];
    const startedAt = new Date(
      typeof givenStart === "string" ? givenStart : new Date(Date.now() - 60_000).toISOString(),
    );
    const values: Record<string, unknown> = {
      state: "final",
      started_at: startedAt.toISOString(),
      finished_at: new Date(startedAt.getTime() + 20).toISOString(),
      principal_type: "user",
      principal: createPseudonym(),
      virtual_server_id: randomResourceId(),
      server_id: randomResourceId(),
      method: "tools/call",
      item_type: "tool",
      item_id: randomResourceId(),
      exposed_name: "jira__search",
      upstream_name: "search",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/tool#call",
      credential_kind: "none",
      outcome: "succeeded",
      duration_ms: 20,
      request_bytes: 64,
      trace_id: "0".repeat(32),
    };
    for (const [field, value] of Object.entries(given)) {
      const column = COLUMNS[field];
      if (column === undefined) throw new Error(`The audit record has no field ${field}.`);
      values[column] = value;
    }
    const id = randomResourceId();
    await useDatabase(this.databaseUrl, (sql) => {
      const row = { tenant_id: tenantId, id, ...values };
      return sql`insert into mcp_gateway.audit_record ${sql(row)}`;
    });
    this.values.set(key, id);
  },
);

Given("I remember {string} as {string}", function (this: GatewayWorld, value: string, key: string) {
  this.values.set(key, value);
});

Given(
  "the audit log of {string} holds {int} records started on {string}",
  async function (this: GatewayWorld, name: string, count: number, day: string) {
    // Many records in one statement, for an export larger than one batch; records 2k and 2k+1 start at the same time.
    const tenantId = requireOrganization(this, name).tenantId;
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, finished_at, principal_type,
          principal, virtual_server_id, method, item_type, decision, reason, outcome, request_bytes, trace_id)
        select ${tenantId}, '0193a000-0000-7008-8000-' || lpad(n::text, 12, '0'), 'final',
          ${day}::date + (n / 2) * interval '1 second', ${day}::date + (n / 2) * interval '1 second' + interval '20 milliseconds',
          'user', 'psn_' || lpad(n::text, 26, '0'), '0193a000-0000-7002-8000-000000000001', 'tools/call', 'tool',
          'allowed', 'granted', 'succeeded', 64, ${"0".repeat(32)}
        from generate_series(1, ${count}) as n`,
    );
  },
);

Given(
  "the audit log of {string} holds {word} calls to {int} servers",
  async function (this: GatewayWorld, name: string, decision: string, count: number) {
    // One call to one tool of each of `count` servers, server n with n calls, so the order is known.
    const tenantId = requireOrganization(this, name).tenantId;
    const reason = decision === "allowed" ? "granted" : "permission_missing";
    const outcome = decision === "denied" ? "denied" : "succeeded";
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, finished_at, principal_type,
          principal, virtual_server_id, server_id, method, item_type, item_id, decision, reason, outcome,
          request_bytes, trace_id)
        select ${tenantId}, '0193a000-0000-7008-8' || lpad(n::text, 3, '0') || '-' || lpad(c::text, 12, '0'), 'final',
          now() - interval '1 hour', now() - interval '1 hour', 'user', 'psn_' || lpad(n::text, 26, '0'),
          '0193a000-0000-7002-8000-' || lpad(n::text, 12, '0'), '0193a000-0000-7001-8000-' || lpad(n::text, 12, '0'), 'tools/call', 'tool',
          '0193a000-0000-7003-8000-' || lpad(n::text, 12, '0'), ${decision}, ${reason}, ${outcome}, 64, ${"0".repeat(32)}
        from generate_series(1, ${count}) as n, generate_series(1, n) as c`,
    );
  },
);
