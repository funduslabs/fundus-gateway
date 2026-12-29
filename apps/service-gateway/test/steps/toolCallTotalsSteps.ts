/**
 * @file The steps of the tool-call totals: calls of real users on an
 * earlier day, under the pseudonym the gateway itself gave each of them,
 * and the request that counts them.
 */
import { type DataTable, Given, Then, When } from "@cucumber/cucumber";
import { interpolate, waitUntil } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import { strictEqual } from "node:assert/strict";
import type { GatewayWorld } from "../support/GatewayWorld.ts";
import { callThroughProxy } from "../support/http/callThroughProxy.ts";
import { sendMcpMessage } from "../support/http/sendMcpMessage.ts";
import { mcpRequestOf } from "../support/mcpRequestOf.ts";
import { addScenarioPrincipal, grantScenarioPermission } from "../support/platform/addScenarioPrincipals.ts";
import { randomResourceId } from "../support/randomResourceId.ts";
import { relationshipOf } from "../support/relationshipOf.ts";
import { requireOrganization } from "../support/requireOrganization.ts";
import { requirePrincipal } from "../support/requirePrincipal.ts";
import { writeRelationship } from "../support/spiceDbRelationships.ts";

/** How long the audit record of a call may take to appear. */
const RECORD_TIMEOUT_MS = 5_000;

/** The names in a comma-separated list; none in an empty one. */
function namesOf(list: string): string[] {
  return list.split(",").flatMap((name) => (name.trim() === "" ? [] : [name.trim()]));
}

/** The value a step remembers a user's pseudonym in the audit log under. */
function pseudonymKeyOf(name: string): string {
  return `${name}Pseudonym`;
}

/**
 * Lets the gateway give a user their pseudonym: a refused call of theirs
 * writes a record that names them by it, which the step then deletes.
 */
async function learnPseudonym(world: GatewayWorld, organization: string, name: string): Promise<void> {
  const tenantId = requireOrganization(world, organization).tenantId;
  const body = mcpRequestOf("tools/call", { name: "jira__search", arguments: {} });
  const since = await useDatabase(
    world.databaseUrl,
    (sql) => sql<{ id: string }[]>`select id from gateway.audit_record where tenant_id = ${tenantId}`,
  );
  const known = new Set(since.map((record) => record.id));
  await sendMcpMessage(world, { name, path: "/v1/mcp/support", body });
  const record = await waitUntil(
    async () => {
      const records = await useDatabase(
        world.databaseUrl,
        (sql) => sql<{ id: string; principal: string }[]>`
          select id, principal from gateway.audit_record
          where tenant_id = ${tenantId} and state = 'final' and principal_type = 'user'`,
      );
      return records.find((candidate) => !known.has(candidate.id));
    },
    { timeoutMs: RECORD_TIMEOUT_MS, description: `the audit record of a call of ${name}` },
  );
  await useDatabase(
    world.databaseUrl,
    (sql) => sql`delete from gateway.audit_record where tenant_id = ${tenantId} and id = ${record.id}`,
  );
  world.values.set(pseudonymKeyOf(name), record.principal);
}

Given(
  "{string} are users of {string} known to its audit log",
  { timeout: 60_000 },
  async function (this: GatewayWorld, names: string, organization: string) {
    for (const name of namesOf(names)) {
      await addScenarioPrincipal(this, { name, organization, type: "user" });
      await grantScenarioPermission(this, name, "gateway.use");
      await learnPseudonym(this, organization, name);
    }
  },
);

Given(
  "{string} is a service of the installation that {string} has enabled",
  async function (this: GatewayWorld, name: string, organization: string) {
    // The platform alone writes `tenant#service`, for the services an operator installed.
    await addScenarioPrincipal(this, { name, organization, type: "service_account" });
    await grantScenarioPermission(this, name, "gateway.use");
    const { tenantId } = requireOrganization(this, organization);
    await writeRelationship(
      this.spiceDb,
      relationshipOf(`tenant:${tenantId}#service@service_account:${requirePrincipal(this, name).id}`),
    );
  },
);

When(
  "I remember the day {int} days ago as {string}",
  function (this: GatewayWorld, days: number, key: string) {
    const then = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    this.values.set(key, then.toISOString().slice(0, 10));
  },
);

Given(
  "these tool calls in {string} on {string}:",
  async function (this: GatewayWorld, organization: string, day: string, table: DataTable) {
    const { tenantId } = requireOrganization(this, organization);
    const rows = table
      .hashes()
      .flatMap(({ caller = "", outcome = "", calls = "" }) =>
        Array.from({ length: Number(calls) }, () => ({ caller, outcome })),
      )
      .map(({ caller, outcome }) => {
        const pseudonym = this.values.get(pseudonymKeyOf(caller));
        const isInFlight = outcome === "in_flight";
        const startedAt = `${interpolate(day, this.values)}T12:00:00.000Z`;
        return {
          tenant_id: tenantId,
          id: randomResourceId(),
          state: isInFlight ? "in_flight" : "final",
          started_at: startedAt,
          finished_at: isInFlight ? null : startedAt,
          principal_type: pseudonym === undefined ? "service_account" : "user",
          principal: pseudonym ?? requirePrincipal(this, caller).id,
          virtual_server_id: randomResourceId(),
          server_id: randomResourceId(),
          method: "tools/call",
          item_type: "tool",
          item_id: randomResourceId(),
          exposed_name: "jira__search",
          upstream_name: "search",
          decision: outcome === "denied" ? "denied" : "allowed",
          reason: outcome === "denied" ? "permission_missing" : "granted",
          outcome: isInFlight ? null : outcome,
          request_bytes: 64,
          trace_id: "0".repeat(32),
        };
      });
    await useDatabase(this.databaseUrl, (sql) => sql`insert into gateway.audit_record ${sql(rows)}`);
  },
);

When(
  "{string} counts the tool calls of {string} on {string}",
  async function (this: GatewayWorld, name: string, people: string, day: string) {
    const userIds = namesOf(people).map((person) => requirePrincipal(this, person).id);
    const { tenantId } = requirePrincipal(this, name);
    const attributes = { date: interpolate(day, this.values), userIds };
    await callThroughProxy(this, {
      name,
      method: "POST",
      path: `/v1/gateways/${tenantId}/count-tool-calls`,
      body: JSON.stringify({ data: { type: "tool-call-totals", attributes } }),
      headers: { accept: "application/vnd.api+json, application/json" },
    });
  },
);

Then(
  "{int} users of {string} have a pseudonym",
  async function (this: GatewayWorld, count: number, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    const mappings = await useDatabase(
      this.databaseUrl,
      (sql) => sql`select 1 from gateway.audit_pseudonym_mapping where tenant_id = ${tenantId}`,
    );
    strictEqual(mappings.length, count);
  },
);
