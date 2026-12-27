/** @file Steps of the guided tour: a person who gets on in it, as the console stores it, and what is left of it. */
import { ok, strictEqual } from "node:assert/strict";
import { Given, Then } from "@cucumber/cucumber";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy } from "../../support/http/callThroughProxy.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";

/** Where a person stands in the tour, as `updateTour` takes it. */
interface TourPlace {
  readonly status: string;
  readonly focus: string;
  readonly step: string;
  readonly call: string;
}

/** Reads the person's tour for its `ETag` and stores where they stand; the answer is the last one. */
async function storeTour(world: GatewayWorld, name: string, attributes: TourPlace): Promise<void> {
  const { id } = requirePrincipal(world, name);
  await callThroughProxy(world, { name, method: "GET", path: "/v1/me/tour" });
  const etag = String(requireLastExchange(world).response.headers["etag"]);
  await callThroughProxy(world, {
    name,
    method: "PATCH",
    path: "/v1/me/tour",
    headers: { "If-Match": etag },
    body: JSON.stringify({ data: { type: "tours", id, attributes } }),
  });
  const { status, text } = requireLastExchange(world).response;
  strictEqual(status, 200, text);
}

Given(
  "{string} is at the step {string} of the tour {string}",
  async function (this: GatewayWorld, name: string, step: string, focus: string) {
    await storeTour(this, name, { status: "running", focus, step, call: "none" });
  },
);

Given(
  "{string} made the call {string} at the step {string} of the tour {string}",
  async function (this: GatewayWorld, name: string, call: string, step: string, focus: string) {
    await storeTour(this, name, { status: "running", focus, step, call });
  },
);

Given(
  "{string} {string} the tour {string} at the step {string} with the call {string}",
  async function (
    this: GatewayWorld,
    name: string,
    status: string,
    focus: string,
    step: string,
    call: string,
  ) {
    await storeTour(this, name, { status, focus, step, call });
  },
);

Then(
  "no tour event of {string} holds {string}",
  async function (this: GatewayWorld, name: string, text: string) {
    const { tenantId } = requireOrganization(this, name);
    const value = interpolate(text, this.values);
    const rows = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ payload: unknown }[]>`
      select payload from mcp_gateway.outbox_message
      where tenant_id = ${tenantId} and payload->>'kind' = 'event'
        and payload->'event'->>'type' like 'mcp-gateway.tour.%'`,
    );
    ok(rows.length > 0, `The outbox of ${name} holds no event of a tour.`);
    ok(!JSON.stringify(rows).includes(value), `An event of a tour of ${name} holds ${value}.`);
  },
);

Then(
  "the gateway holds {int} tour(s) of {string}",
  async function (this: GatewayWorld, count: number, name: string) {
    const { tenantId } = requireOrganization(this, name);
    const [row] = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ count: number }[]>`
      select count(*)::int as count from mcp_gateway.tours_tour where tenant_id = ${tenantId}`,
    );
    strictEqual(row?.count, count);
  },
);
