import { strictEqual } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import { useDatabase, waitUntil } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** How long the dispatcher may take to deliver an event it holds. */
const DELIVERY_TIMEOUT_MS = 10_000;

Then(
  "the outbox holds {int} event(s) {string} of {string}",
  async function (this: GatewayWorld, count: number, type: string, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const rows = await useDatabase(
      this.environment.postgres.url,
      (sql) => sql<{ count: number }[]>`
        select count(*)::int as count from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and payload->>'kind' = 'event' and payload->'event'->>'type' = ${type}`,
    );
    strictEqual(rows[0]?.count, count, `The outbox holds ${rows[0]?.count} events ${type} of ${name}.`);
  },
);

Then(
  "the outbox holds {int} relationship write(s) of {string}",
  async function (this: GatewayWorld, count: number, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const rows = await useDatabase(
      this.environment.postgres.url,
      (sql) => sql<{ count: number }[]>`
        select count(*)::int as count from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and payload->>'kind' = 'relationshipWrite'`,
    );
    strictEqual(rows[0]?.count, count, `The outbox holds ${rows[0]?.count} relationship writes of ${name}.`);
  },
);

Then(
  "the outbox of {string} delivered everything",
  { timeout: DELIVERY_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    await waitUntil(
      async () => {
        const rows = await useDatabase(
          this.environment.postgres.url,
          (sql) => sql<{ count: number }[]>`
            select count(*)::int as count from mcp_gateway.outbox_message
            where tenant_id = ${tenantId} and status <> 'processed'`,
        );
        return rows[0]?.count === 0 ? true : undefined;
      },
      { timeoutMs: DELIVERY_TIMEOUT_MS, description: `the outbox of ${name} to be delivered` },
    );
  },
);

Then("the platform received the event {string} once", function (this: GatewayWorld, type: string) {
  const received = this.fakePlatform.receivedEvents().filter((event) => event.type === type);
  strictEqual(received.length, 1, `The platform received ${received.length} events ${type}.`);
});
