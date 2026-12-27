import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { postgresUrl, useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy, sendThroughProxy } from "../../support/http/callThroughProxy.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** How long the sweeper may take to close a re-identification past its deadline. */
const SWEEP_TIMEOUT_MS = 10_000;

Given(
  "I remember the latest audit record of {string} as {string}",
  async function (this: GatewayWorld, name: string, key: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const [record] = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ id: string }[]>`
        select id from mcp_gateway.audit_record where tenant_id = ${tenantId}
        order by started_at desc, id desc limit 1`,
    );
    ok(record !== undefined, `The audit log of ${name} holds no record.`);
    this.values.set(key, record.id);
  },
);

Given(
  "{string} requested the re-identification {string} of the audit record {string}",
  async function (this: GatewayWorld, principal: string, key: string, record: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/reidentifications",
      body: JSON.stringify({
        data: {
          type: "reidentifications",
          attributes: { reason: "Suspected data exfiltration through the ticket search." },
          relationships: { auditRecords: { data: [{ type: "audit-records", id: `{${record}}` }] } },
        },
      }),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 201, `Requesting ${key} answered ${response.status}: ${response.text}`);
    this.values.set(key, (response.json as { data: { id: string } }).data.id);
  },
);

Given(
  "{string} approved the re-identification {string}",
  async function (this: GatewayWorld, principal: string, key: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: `/v1/reidentifications/{${key}}/approve`,
      body: JSON.stringify({ meta: { reason: "The occasion justifies it." } }),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 200, `Approving ${key} answered ${response.status}: ${response.text}`);
  },
);

/**
 * The erasure of a user as `@fundusstack/server-sdk/pseudonymization` leaves it: the
 * mapping row of the pseudonym is gone, so the
 * pseudonym leads to nobody. Written as the owner, past row-level security.
 */
Given(
  "the person behind the pseudonym {string} of {string} was erased",
  async function (this: GatewayWorld, pseudonym: string, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const value = this.values.get(pseudonym) ?? pseudonym;
    const deleted = await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        delete from mcp_gateway.audit_pseudonym_mapping
        where tenant_id = ${tenantId} and pseudonym = ${value} returning pseudonym`,
    );
    strictEqual(deleted.length, 1, `The pseudonym ${value} has no mapping row.`);
  },
);

/**
 * Moves the deadline of an open re-identification, and the expiry of its
 * pending approval, into the past, as if its 7 days or its reveal window
 * had passed.
 */
Given(
  "the re-identification {string} of {string} is past its deadline",
  async function (this: GatewayWorld, key: string, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const id = this.values.get(key) ?? key;
    await useDatabase(this.databaseUrl, async (sql) => {
      await sql`
        update mcp_gateway.reidentifications_deadline set due_at = now() - interval '1 second'
        where tenant_id = ${tenantId} and reidentification_id = ${id}`;
      await sql`
        update mcp_gateway.approvals_request set expires_at = now() - interval '1 second'
        where tenant_id = ${tenantId} and status = 'pending'
          and id = (select approval_id from mcp_gateway.reidentifications_request
            where tenant_id = ${tenantId} and id = ${id})`;
    });
  },
);

Then(
  "the re-identification {string} of {string} is closed as {string}",
  { timeout: SWEEP_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, key: string, name: string, reason: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const id = this.values.get(key) ?? key;
    const deadline = Date.now() + SWEEP_TIMEOUT_MS;
    let row: { status: string; close_reason: string | null } | undefined;
    do {
      [row] = await useDatabase(
        this.databaseUrl,
        (sql) => sql<{ status: string; close_reason: string | null }[]>`
          select status, close_reason from mcp_gateway.reidentifications_request
          where tenant_id = ${tenantId} and id = ${id}`,
      );
      if (row?.status === "closed") break;
      await setTimeout(100);
    } while (Date.now() < deadline);
    strictEqual(row?.status, "closed", `The re-identification ${key} is ${row?.status}.`);
    strictEqual(row?.close_reason, reason);
  },
);

Then(
  "no event of {string} in the outbox holds {string}",
  async function (this: GatewayWorld, name: string, text: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const value = interpolate(text, this.values);
    const rows = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ payload: unknown }[]>`
        select payload from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and payload->>'kind' = 'event'
          and payload->'event'->>'type' like 'mcp-gateway.reidentification.%'`,
    );
    ok(rows.length > 0, `The outbox of ${name} holds no re-identification event.`);
    ok(!JSON.stringify(rows).includes(value), `A re-identification event of ${name} holds ${value}.`);
  },
);

When(
  "{string} reveals the re-identification {string} twice at once",
  async function (this: GatewayWorld, principal: string, key: string) {
    const statuses = await Promise.all(
      [0, 1].map(async () => {
        const exchange = await sendThroughProxy(this, {
          name: principal,
          method: "POST",
          path: `/v1/reidentifications/{${key}}/reveal`,
        });
        return exchange.response.status;
      }),
    );
    this.values.set("concurrentStatuses", statuses.toSorted((left, right) => left - right).join(","));
  },
);

When(
  "{string} approves and {string} rejects the re-identification {string} at once",
  async function (this: GatewayWorld, approver: string, rejecter: string, key: string) {
    const statuses = await Promise.all(
      [
        [approver, "approve"],
        [rejecter, "reject"],
      ].map(async ([name, decision]) => {
        const exchange = await sendThroughProxy(this, {
          name: name as string,
          method: "POST",
          path: `/v1/reidentifications/{${key}}/${decision as string}`,
          body: JSON.stringify({ meta: { reason: "Decided at the same moment." } }),
        });
        return exchange.response.status;
      }),
    );
    this.values.set("concurrentStatuses", statuses.toSorted((left, right) => left - right).join(","));
  },
);

Then("the concurrent answers are {string}", function (this: GatewayWorld, expected: string) {
  strictEqual(this.values.get("concurrentStatuses"), expected);
});

/**
 * The cross-tenant access of the sweeper, as the application
 * role: in a sweeper transaction it reads the deadlines of every tenant
 * that has one (as the owner sees them past row-level security), but writes
 * none and sees no request or approval of any tenant.
 */
Then(
  "in a sweeper transaction the application role reads every tenant's deadlines and nothing else",
  async function (this: GatewayWorld) {
    const { postgres } = this.environment;
    const tenantsOf = (rows: readonly { tenant_id: string }[]): string[] =>
      rows.map((row) => row.tenant_id).toSorted();
    const expected = tenantsOf(
      await useDatabase(
        postgres.url,
        (sql) => sql<{ tenant_id: string }[]>`
          select distinct tenant_id from mcp_gateway.reidentifications_deadline`,
      ),
    );
    ok(expected.length > 0, "No tenant has a deadline.");
    const url = postgresUrl({ endpoint: postgres, role: postgres.application });
    await useDatabase(url, async (sql) => {
      await sql.begin(async (transaction) => {
        await transaction`select set_config('app.reidentification_sweeper', 'on', true)`;
        const deadlines = await transaction<{ tenant_id: string }[]>`
          select distinct tenant_id from mcp_gateway.reidentifications_deadline`;
        deepStrictEqual(
          tenantsOf(deadlines),
          expected,
          "The sweeper does not read every tenant's deadlines.",
        );
        const requests = await transaction`select 1 from mcp_gateway.reidentifications_request`;
        strictEqual(requests.length, 0, "The sweeper reads re-identifications.");
        const approvals = await transaction`select 1 from mcp_gateway.approvals_request`;
        strictEqual(approvals.length, 0, "The sweeper reads approvals.");
        const updated = await transaction`
          update mcp_gateway.reidentifications_deadline set due_at = now() returning 1`;
        strictEqual(updated.length, 0, "The sweeper changes deadlines.");
      });
    });
  },
);
