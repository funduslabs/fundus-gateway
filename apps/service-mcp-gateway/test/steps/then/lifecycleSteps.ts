import { Then } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { waitUntil } from "@fundusstack/testing-sdk/steps";
import { deletionOf, platformDeletionOf } from "../../support/deletionOf.ts";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/**
 * Tables whose rows the purge keeps: the outbox delivers what was queued when
 * the tenant lives on (checked by "the outbox holds …"),
 * the purge's own delivery is recorded after it (checked by "the gateway
 * handled … deliveries"), and Drizzle's journal belongs to no tenant.
 */
const KEPT_TABLES: ReadonlySet<string> = new Set([
  "outbox_message",
  "lifecycle_delivery",
  "__drizzle_migrations",
]);

Then(
  "the gateway holds no row of {string} but its outbox and deliveries",
  async function (this: GatewayWorld, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    const left = await useDatabase(this.databaseUrl, async (sql) => {
      const tables = await sql<{ name: string }[]>`
        select table_name as name from information_schema.columns
        where table_schema = 'mcp_gateway' and column_name = 'tenant_id' order by table_name`;
      const counts: string[] = [];
      for (const { name } of tables) {
        if (KEPT_TABLES.has(name)) continue;
        const [row] = await sql<{ count: number }[]>`
          select count(*)::int as count from ${sql("mcp_gateway")}.${sql(name)} where tenant_id = ${tenantId}`;
        if ((row?.count ?? 0) > 0) counts.push(`${name}: ${row?.count}`);
      }
      return counts;
    });
    deepStrictEqual(left, []);
  },
);

Then("the gateway holds rows of {string}", async function (this: GatewayWorld, organization: string) {
  const { tenantId } = requireOrganization(this, organization);
  const [row] = await useDatabase(
    this.databaseUrl,
    (sql) => sql<{ count: number }[]>`
        select count(*)::int as count from mcp_gateway.servers_server where tenant_id = ${tenantId}`,
  );
  strictEqual((row?.count ?? 0) > 0, true, `The gateway holds no server of "${organization}".`);
});

Then(
  /^the definition checks of "([^"]*)" are (paused|running)$/,
  async function (this: GatewayWorld, organization: string, state: string) {
    const { tenantId } = requireOrganization(this, organization);
    const rows = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ paused: boolean }[]>`
        select paused from mcp_gateway.servers_definition_check where tenant_id = ${tenantId}`,
    );
    strictEqual(rows.length > 0, true, `"${organization}" has no definition check.`);
    deepStrictEqual(
      rows.map((row) => row.paused),
      rows.map(() => state === "paused"),
    );
  },
);

Then(
  "the gateway handled {int} deliver(y)(ies) of {string}",
  async function (this: GatewayWorld, expected: number, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    const [row] = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ count: number }[]>`
        select count(*)::int as count from mcp_gateway.lifecycle_delivery where tenant_id = ${tenantId}`,
    );
    strictEqual(row?.count ?? 0, expected);
  },
);

Then(
  /^the platform awaits the confirmation of the deletion of (the tenant|the gateway's data) of "([^"]*)"$/,
  async function (this: GatewayWorld, what: string, organization: string) {
    if (!this.isRealPlatform) {
      strictEqual(this.fakePlatform.deletionConfirmedAt(deletionOf(this, what, organization)), null);
      return;
    }
    const { tenantId } = requireOrganization(this, organization);
    const isConfirmed = await this.environment.platform.client.isDeletionConfirmed(
      tenantId,
      platformDeletionOf(what),
    );
    strictEqual(isConfirmed, false, `The deletion of ${what} of "${organization}" was confirmed.`);
  },
);

Then(
  /^the platform received the confirmation of the deletion of (the tenant|the gateway's data) of "([^"]*)"$/,
  { timeout: 20_000 },
  async function (this: GatewayWorld, what: string, organization: string) {
    if (!this.isRealPlatform) {
      const confirmedAt = this.fakePlatform.deletionConfirmedAt(deletionOf(this, what, organization));
      ok(typeof confirmedAt === "string", `The deletion of ${what} of "${organization}" was not confirmed.`);
      return;
    }
    // The real platform delivers the deletion through its outbox, and the gateway confirms it after the purge.
    const { tenantId } = requireOrganization(this, organization);
    const { client } = this.environment.platform;
    await waitUntil(
      async () => ((await client.isDeletionConfirmed(tenantId, platformDeletionOf(what))) ? true : undefined),
      { timeoutMs: 15_000, intervalMs: 250, description: `the confirmation of the deletion of ${what}` },
    );
  },
);
