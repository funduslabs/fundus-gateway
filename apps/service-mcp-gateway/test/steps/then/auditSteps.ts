import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { createId } from "@funduslabs/core";
import { eventSchema } from "@funduslabs/mcp-gateway-contracts";
import { interpolate, useDatabase, waitUntil } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";

/** How long a record may take to reach its final state. */
const RECORD_TIMEOUT_MS = 5_000;

/** The columns of an audit record the scenarios compare, under the names of ADR 0003 §1. */
interface AuditRecordView {
  readonly [column: string]: unknown;
}

/** Every audit record of an organisation, oldest first, read past row-level security. */
async function auditRecordsOf(world: GatewayWorld, name: string): Promise<AuditRecordView[]> {
  const tenantId = requireOrganization(world, name).tenantId;
  return useDatabase(
    world.environment.postgres.url,
    (sql) => sql<AuditRecordView[]>`
      select id, tenant_id as "tenantId", state, principal_type as "principalType", principal,
        client_id as "clientId", virtual_server_id as "virtualServerId", server_id as "serverId",
        method, item_type as "itemType", item_id as "itemId", exposed_name as "exposedName",
        upstream_name as "upstreamName", definition_hash as "definitionHash", decision, reason,
        permission, credential_kind as "credentialKind", outcome, error_code::float8 as "errorCode",
        upstream_error as "upstreamError", rounds, duration_ms as "durationMs",
        upstream_duration_ms as "upstreamDurationMs", request_bytes as "requestBytes",
        trace_id as "traceId", started_at as "startedAt", finished_at as "finishedAt"
      from mcp_gateway.audit_record where tenant_id = ${tenantId} order by started_at, id`,
  );
}

/** The one audit record of an organisation; fails unless there is exactly one. */
async function onlyAuditRecordOf(world: GatewayWorld, name: string): Promise<AuditRecordView> {
  const records = await auditRecordsOf(world, name);
  strictEqual(records.length, 1, `The audit log of ${name} holds ${records.length} records.`);
  return records[0] as AuditRecordView;
}

Then(
  "the audit log of {string} holds {int} record(s)",
  async function (this: GatewayWorld, name: string, count: number) {
    const records = await auditRecordsOf(this, name);
    strictEqual(records.length, count, `The audit log of ${name} holds ${records.length} records.`);
  },
);

/** The latest audit record of an organisation; fails without any. */
async function latestAuditRecordOf(world: GatewayWorld, name: string): Promise<AuditRecordView> {
  const records = await auditRecordsOf(world, name);
  ok(records.length > 0, `The audit log of ${name} holds no record.`);
  return records.at(-1) as AuditRecordView;
}

/** Compares a record, once final, with the columns of `expected`. */
async function assertAuditRecord(
  world: GatewayWorld,
  read: () => Promise<AuditRecordView>,
  expected: string,
): Promise<void> {
  const shape = JSON.parse(interpolate(expected, world.values)) as Record<string, unknown>;
  // A cancelled call is finalised after the client went away, so the record may still be in flight.
  let record = await read();
  const deadline = Date.now() + RECORD_TIMEOUT_MS;
  while (record["state"] !== "final" && Date.now() < deadline) {
    await setTimeout(100);
    record = await read();
  }
  for (const [column, value] of Object.entries(shape)) {
    deepStrictEqual(
      record[column],
      value,
      `The audit record's ${column} is ${JSON.stringify(record[column])}.`,
    );
  }
}

Then(
  "the audit record of {string} has:",
  { timeout: RECORD_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, name: string, expected: string) {
    await assertAuditRecord(this, () => onlyAuditRecordOf(this, name), expected);
  },
);

Then(
  "the latest audit record of {string} has:",
  { timeout: RECORD_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, name: string, expected: string) {
    await assertAuditRecord(this, () => latestAuditRecordOf(this, name), expected);
  },
);

Then(
  "the audit record of {string} names {string} by a pseudonym I remember as {string}",
  async function (this: GatewayWorld, name: string, principalName: string, key: string) {
    const record = await onlyAuditRecordOf(this, name);
    const principal = requirePrincipal(this, principalName);
    strictEqual(record["principalType"], "user");
    ok(
      typeof record["principal"] === "string" && /^psn_[0-9a-hjkmnp-tv-z]{26}$/u.test(record["principal"]),
      `The audit record names ${String(record["principal"])}, not a pseudonym.`,
    );
    ok(record["principal"] !== principal.id, "The audit record names the user id.");
    this.values.set(key, record["principal"]);
  },
);

Then(
  "every audit record of {string} names {string} by the same pseudonym",
  async function (this: GatewayWorld, name: string, principalName: string) {
    const records = await auditRecordsOf(this, name);
    const principal = requirePrincipal(this, principalName);
    const pseudonyms = new Set(records.map((record) => record["principal"]));
    strictEqual(pseudonyms.size, 1, `The audit log of ${name} names ${pseudonyms.size} principals.`);
    ok(!pseudonyms.has(principal.id), "The audit log names the user id.");
  },
);

Then(
  "the audit records and the events of {string} never name {string}",
  async function (this: GatewayWorld, name: string, principalName: string) {
    await assertNeverHeld(this, name, requirePrincipal(this, principalName).id);
  },
);

Then(
  "the audit records and the events of {string} never hold {string}",
  async function (this: GatewayWorld, name: string, text: string) {
    await assertNeverHeld(this, name, text);
  },
);

/**
 * Fails when an audit record, a call event in the outbox or a call event
 * the platform received for the organisation holds the text, e.g. a user id
 * or an argument (ADR 0003 §1: neither is stored).
 */
async function assertNeverHeld(world: GatewayWorld, name: string, text: string): Promise<void> {
  const tenantId = requireOrganization(world, name).tenantId;
  const records = await auditRecordsOf(world, name);
  const outbox = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<{ payload: unknown }[]>`
      select payload from mcp_gateway.outbox_message
      where tenant_id = ${tenantId} and payload->>'kind' = 'event'
        and payload->'event'->>'type' in ('mcp_gateway.tool_called', 'mcp_gateway.tool_denied')`,
  );
  const delivered = world.fakePlatform
    .receivedEvents()
    .filter((event) => event.tenantId === tenantId && event.type.startsWith("mcp_gateway.tool_"));
  ok(outbox.length > 0, `The outbox of ${name} holds no call event.`);
  for (const [where, value] of [
    ["an audit record", records],
    ["the outbox", outbox],
    ["a delivered event", delivered],
  ] as const) {
    ok(!JSON.stringify(value).includes(text), `${where} of ${name} holds ${text}.`);
  }
}

Then(
  "every call event the platform received for {string} matches its contract and its audit record",
  async function (this: GatewayWorld, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const records = new Set((await auditRecordsOf(this, name)).map((record) => record["id"]));
    const delivered = this.fakePlatform
      .receivedEvents()
      .filter((event) => event.tenantId === tenantId && event.type.startsWith("mcp_gateway.tool_"));
    ok(delivered.length > 0, `The platform received no call event of ${name}.`);
    for (const { receivedAt: _receivedAt, ...event } of delivered) {
      const parsed = eventSchema.safeParse(event);
      ok(parsed.success, `${event.type} breaks its contract: ${parsed.error?.message ?? ""}`);
      const data = event.data as Record<string, unknown>;
      ok(records.has(data["auditRecordId"]), `${event.type} names no audit record of ${name}.`);
    }
  },
);

Then(
  "the audit record of {string} names the service account {string}",
  async function (this: GatewayWorld, name: string, principalName: string) {
    const record = await onlyAuditRecordOf(this, name);
    strictEqual(record["principalType"], "service_account");
    strictEqual(record["principal"], requirePrincipal(this, principalName).id);
  },
);

Then(
  "the pseudonym keys of {string} are kept apart by row-level security",
  async function (this: GatewayWorld, _name: string) {
    // audit_pseudonym_key is exempt from the contract's key check only (contractSteps.ts); its isolation is checked here.
    const [table] = await useDatabase(
      this.environment.postgres.url,
      (sql) => sql<{ forced: boolean; policies: string[] }[]>`
        select c.relforcerowsecurity as forced,
          array(select pg_get_expr(p.polqual, p.polrelid) from pg_policy p where p.polrelid = c.oid) as policies
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'mcp_gateway' and c.relname = 'audit_pseudonym_key'`,
    );
    ok(table?.forced === true, "audit_pseudonym_key does not force row-level security.");
    deepStrictEqual(table.policies, ["(tenant_id = current_setting('app.tenant_id'::text, true))"]);
  },
);

When(
  "the call record {string} of {string} was left in flight an hour ago",
  async function (this: GatewayWorld, key: string, name: string) {
    // A replica that died during a call leaves its record in flight (ADR 0002 §8.5).
    const tenantId = requireOrganization(this, name).tenantId;
    const id = createId("aud");
    await useDatabase(
      this.environment.postgres.url,
      (sql) => sql`
        insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, principal_type, principal,
          virtual_server_id, server_id, method, item_type, item_id, exposed_name, decision, reason, permission,
          request_bytes, trace_id)
        values (${tenantId}, ${id}, 'in_flight', now() - interval '1 hour', 'service_account',
          ${createId("sac")}, ${this.values.get("support") ?? ""}, ${this.values.get("jiraServer") ?? ""},
          'tools/call', 'tool', ${this.values.get("jiraSearch") ?? ""}, 'jira__search', 'allowed', 'granted',
          'mcp_gateway/tool#call', 2, ${"0".repeat(32)})`,
    );
    await useDatabase(
      this.environment.postgres.url,
      (sql) => sql`
        insert into mcp_gateway.audit_in_flight (tenant_id, record_id, expires_at)
        values (${tenantId}, ${id}, now() - interval '1 minute')`,
    );
    this.values.set(key, id);
  },
);

/** Seeds final records of calls as the call path writes them, independent of the upstream server's timing. */
async function seedCalls(
  world: GatewayWorld,
  input: {
    readonly name: string;
    readonly count: number;
    readonly decision: string;
    readonly principalName: string;
    readonly tool: string;
    readonly startedAt?: string;
    readonly reason?: string;
  },
): Promise<void> {
  const tenantId = requireOrganization(world, input.name).tenantId;
  const toolId = interpolate(input.tool, world.values);
  const startedAt =
    input.startedAt === undefined ? new Date() : new Date(interpolate(input.startedAt, world.values));
  const pseudonymKey = `${input.principalName}Pseudonym`;
  const pseudonym = world.values.get(pseudonymKey) ?? createId("psn");
  world.values.set(pseudonymKey, pseudonym);
  const observed = input.decision === "observed";
  const denied = input.decision === "denied";
  ok(
    observed || denied || input.decision === "allowed",
    `A seeded call is observed, denied or allowed, not ${input.decision}.`,
  );
  const reason = input.reason ?? (observed ? "permission_missing" : "granted");
  for (let index = 0; index < input.count; index += 1) {
    await useDatabase(
      world.environment.postgres.url,
      (sql) => sql`
        insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, finished_at, principal_type,
          principal, virtual_server_id, server_id, method, item_type, item_id, exposed_name, upstream_name,
          decision, reason, permission, credential_kind, outcome, request_bytes, trace_id)
        select tool.tenant_id, ${createId("aud")}, 'final', ${startedAt}, ${startedAt}, 'user', ${pseudonym},
          ${world.values.get("support") ?? "vsv_unknown"}, tool.server_id, 'tools/call', 'tool', tool.id,
          tool.name, tool.name, ${input.decision}, ${reason},
          'mcp_gateway/tool#call', 'none', ${denied ? "denied" : "succeeded"}, 2, ${"0".repeat(32)}
        from mcp_gateway.servers_tool tool where tool.tenant_id = ${tenantId} and tool.id = ${toolId}`,
    );
  }
}

Given(
  "the audit log of {string} holds {int} {word} call(s) of {string} to the tool {string}",
  async function (
    this: GatewayWorld,
    name: string,
    count: number,
    decision: string,
    principalName: string,
    tool: string,
  ) {
    await seedCalls(this, { name, count, decision, principalName, tool });
  },
);

Given(
  "the audit log of {string} holds {int} {word} call(s) of {string} to the tool {string} at {string}",
  async function (
    this: GatewayWorld,
    name: string,
    count: number,
    decision: string,
    principalName: string,
    tool: string,
    startedAt: string,
  ) {
    await seedCalls(this, { name, count, decision, principalName, tool, startedAt });
  },
);

Given(
  "the audit log of {string} holds {int} denied call(s) of {string} to the tool {string} for {string}",
  async function (
    this: GatewayWorld,
    name: string,
    count: number,
    principalName: string,
    tool: string,
    reason: string,
  ) {
    await seedCalls(this, { name, count, decision: "denied", principalName, tool, reason });
  },
);

When(
  "I remember the time {int} days ago as {string}",
  function (this: GatewayWorld, days: number, key: string) {
    this.values.set(key, new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString());
  },
);

When(
  "the audit records of {string} were made {int} days ago",
  async function (this: GatewayWorld, name: string, days: number) {
    // Moves the calls so far back in time, as if they had been made then.
    const tenantId = requireOrganization(this, name).tenantId;
    await useDatabase(
      this.environment.postgres.url,
      (sql) => sql`
        update mcp_gateway.audit_record
        set started_at = started_at - make_interval(days => ${days}),
          finished_at = finished_at - make_interval(days => ${days})
        where tenant_id = ${tenantId}`,
    );
  },
);

Then(
  "the sweeper finalises the call record {string} of {string} as unknown",
  { timeout: RECORD_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, key: string, name: string) {
    const id = this.values.get(key);
    await waitUntil(
      async () => {
        const record = (await auditRecordsOf(this, name)).find((candidate) => candidate["id"] === id);
        return record?.["state"] === "final" && record["outcome"] === "unknown" ? true : undefined;
      },
      { timeoutMs: RECORD_TIMEOUT_MS, description: `the sweeper to finalise ${key}` },
    );
  },
);
