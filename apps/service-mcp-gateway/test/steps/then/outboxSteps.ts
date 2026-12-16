import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { Given, Then } from "@cucumber/cucumber";
import { interpolate, useDatabase, waitUntil } from "@fundusstack/testing";
import { eventSchema } from "@fundusstack/mcp-gateway-contracts";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** How long the dispatcher may take to deliver an event it holds. */
const DELIVERY_TIMEOUT_MS = 10_000;

/** The members of the plain envelope, sorted. */
const ENVELOPE_MEMBERS = ["actor", "audience", "data", "id", "occurredAt", "tenantId", "type"];

/** The latest event of a type in an organisation's outbox, as the gateway delivers it. */
async function lastOutboxEventOf(
  world: GatewayWorld,
  type: string,
  name: string,
): Promise<Record<string, unknown>> {
  const tenantId = requireOrganization(world, name).tenantId;
  const [row] = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<{ event: Record<string, unknown> }[]>`
      select payload->'event' as event from mcp_gateway.outbox_message
      where tenant_id = ${tenantId} and payload->>'kind' = 'event' and payload->'event'->>'type' = ${type}
      order by position desc limit 1`,
  );
  ok(row !== undefined, `The outbox of ${name} holds no event ${type}.`);
  return row.event;
}

Then(
  "the last event {string} of {string} in the outbox is the plain envelope with:",
  async function (this: GatewayWorld, type: string, name: string, expected: string) {
    const event = await lastOutboxEventOf(this, type, name);
    deepStrictEqual(Object.keys(event).toSorted(), ENVELOPE_MEMBERS);
    eventSchema.parse(event);
    for (const [member, value] of Object.entries(JSON.parse(interpolate(expected, this.values)) as object)) {
      deepStrictEqual(event[member], value, `The member ${member} of ${type} differs.`);
    }
  },
);

Then(
  "the actor of the last event {string} of {string} in the outbox is a pseudonym",
  async function (this: GatewayWorld, type: string, name: string) {
    const event = await lastOutboxEventOf(this, type, name);
    deepStrictEqual(Object.keys(event).toSorted(), ENVELOPE_MEMBERS);
    const actor = event.actor as Record<string, unknown>;
    deepStrictEqual(Object.keys(actor).toSorted(), ["id", "type"]);
    strictEqual(actor.type, "user");
    ok(/^psn_[0-9a-hjkmnp-tv-z]{26}$/u.test(String(actor.id)), `The actor of ${type} is no pseudonym.`);
  },
);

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

/** The key under which a scenario remembers the last outbox position of an organisation. */
function outboxMarkOf(name: string): string {
  return `outboxMark:${name}`;
}

/** The highest outbox position of an organisation's messages, `0` without any. */
async function lastOutboxPositionOf(world: GatewayWorld, name: string): Promise<number> {
  const tenantId = requireOrganization(world, name).tenantId;
  const rows = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<{ position: number }[]>`
      select coalesce(max(position), 0)::int as position from mcp_gateway.outbox_message
      where tenant_id = ${tenantId}`,
  );
  return rows[0]?.position ?? 0;
}

Given("I mark the end of the outbox of {string}", async function (this: GatewayWorld, name: string) {
  this.values.set(outboxMarkOf(name), String(await lastOutboxPositionOf(this, name)));
});

Then("the outbox of {string} holds no row after the mark", async function (this: GatewayWorld, name: string) {
  const mark = this.values.get(outboxMarkOf(name));
  ok(mark !== undefined, `The end of the outbox of ${name} was not marked.`);
  const tenantId = requireOrganization(this, name).tenantId;
  const rows = await useDatabase(
    this.environment.postgres.url,
    (sql) => sql<{ type: string | null }[]>`
        select coalesce(payload->'event'->>'type', payload->>'kind') as type from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and position > ${Number(mark)}`,
  );
  const types = Array.from(rows, (row) => row.type);
  deepStrictEqual(types, [], `The outbox of ${name} holds new rows: ${types.join(", ")}.`);
});

Then("the platform received the event {string} once", function (this: GatewayWorld, type: string) {
  const received = this.fakePlatform.receivedEvents().filter((event) => event.type === type);
  strictEqual(received.length, 1, `The platform received ${received.length} events ${type}.`);
});
