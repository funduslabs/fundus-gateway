import { Given, Then, When } from "@cucumber/cucumber";
import { createUuidV7 } from "@fundusstack/platform-sdk/core";
import { interpolate } from "@fundusstack/testing-sdk/steps";
import { postgresUrl, useDatabase } from "@fundusstack/testing-sdk/environment";
import { deepStrictEqual, ok } from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** Several rounds of the sweeper, which looks every 200 ms in the tests. */
const SWEEPS_MS = 1500;

Given(
  "the outbox of {string} holds a message that was given up",
  async function (this: GatewayWorld, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        insert into mcp_gateway.outbox_message (tenant_id, id, payload, status, attempts)
        values (${tenantId}, ${createUuidV7()}, '{"kind":"event"}', 'dead', 10)`,
    );
  },
);

/** A relationship change in the outbox, as far as the step below reads it. */
interface IQueuedChange {
  readonly updates: readonly { readonly relationship: { readonly resource: unknown } }[];
}

/**
 * Queues what the gateway wrote about a server once more, for a server that does not exist, and remembers its ID.
 * Without what it wrote about the tools: those exist, so the platform would refuse the whole change.
 */
Given(
  /^the outbox of "([^"]*)" holds the relationships of "([^"]*)" for a server "([^"]*)", (due in|which another replica holds for) (\d+) seconds$/,
  async function (
    this: GatewayWorld,
    organization: string,
    server: string,
    name: string,
    state: string,
    seconds: string,
  ) {
    const { tenantId } = requireOrganization(this, organization);
    const serverId = interpolate(server, this.values);
    const copyId = createUuidV7();
    const wait = `${seconds} seconds`;
    const isHeld = state !== "due in";
    await useDatabase(this.databaseUrl, async (sql) => {
      const [written] = await sql<{ payload: string }[]>`
        select payload::text as payload from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and payload->>'kind' = 'relationshipWrite'
          and payload::text like ${`%${serverId}%`}
        order by position limit 1`;
      ok(written !== undefined, `The outbox of ${organization} holds no relationships of ${server}.`);
      const copy = JSON.parse(written.payload.replaceAll(serverId, copyId)) as IQueuedChange;
      const updates = copy.updates.filter(({ relationship }) =>
        JSON.stringify(relationship.resource).includes(copyId),
      );
      ok(updates.length > 0, `The change names no relationship of ${server} itself.`);
      await sql`
        insert into mcp_gateway.outbox_message (tenant_id, id, payload, attempts, available_at, locked_until)
        values (${tenantId}, ${createUuidV7()}, ${JSON.stringify({ ...copy, updates })}::text::jsonb,
          ${isHeld ? 1 : 0}, now() + ${isHeld ? "0 seconds" : wait}::interval,
          case when ${isHeld} then now() + ${wait}::interval end)`;
    });
    this.values.set(name, copyId);
  },
);

When(
  "a transaction of the sweeper deletes every handled event of {string}",
  async function (this: GatewayWorld, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    const { postgres } = this.environment;
    // As the gateway's own role, which row-level security holds, and not as the superuser of the other steps.
    await useDatabase(postgresUrl({ endpoint: postgres, role: postgres.application }), (sql) =>
      sql.begin(async (transaction) => {
        await transaction`select set_config('app.lifecycle_sweeper', 'on', true)`;
        await transaction`delete from mcp_gateway.lifecycle_delivery where tenant_id = ${tenantId}`;
      }),
    );
  },
);

When("{int} seconds have passed", async function (seconds: number) {
  await setTimeout(seconds * 1000);
});

When(
  /^the gateway handled "([^"]*)" of "([^"]*)" (\d+) days and (\d+) hours? ago$/,
  async function (this: GatewayWorld, eventType: string, organization: string, days: string, hours: string) {
    const { tenantId } = requireOrganization(this, organization);
    const age = `${days} days ${hours} hours`;
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        insert into mcp_gateway.lifecycle_delivery (tenant_id, webhook_id, event_type, handled_at)
        values (${tenantId}, ${`evt_${createUuidV7()}`}, ${eventType}, now() - ${age}::interval)`,
    );
  },
);

Then(
  /^the gateway comes to hold (\d+) deliver(?:y|ies) and (\d+) messages? of "([^"]*)"$/,
  async function (this: GatewayWorld, deliveries: string, messages: string, organization: string) {
    // Waits also when rows have to stay: a sweeper that takes too much needs the time to do it.
    await setTimeout(SWEEPS_MS);
    const { tenantId } = requireOrganization(this, organization);
    const [row] = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ deliveries: number; messages: number }[]>`
        select
          (select count(*)::int from mcp_gateway.lifecycle_delivery where tenant_id = ${tenantId}) as deliveries,
          (select count(*)::int from mcp_gateway.outbox_message
            where tenant_id = ${tenantId} and status = 'dead') as messages`,
    );
    deepStrictEqual({ ...row }, { deliveries: Number(deliveries), messages: Number(messages) });
  },
);
