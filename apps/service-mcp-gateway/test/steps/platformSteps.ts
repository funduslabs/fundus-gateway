/**
 * @file The platform's steps of the features, with the texts of
 * `defineFakePlatformSteps` of `@fundusstack/testing-sdk/fakes`: organisations,
 * users and service accounts with permissions, relationships in SpiceDB,
 * calls through the platform's proxy and the events the platform received
 * (on the real platform: delivered to the run's webhook receiver).
 * A scenario tagged `@platform` runs them against the real platform
 * (`GatewayWorld.isRealPlatform`), every other one against the fake platform.
 */
import { Given, Then, When } from "@cucumber/cucumber";
import { interpolate, waitUntil } from "@fundusstack/testing-sdk/steps";
import { ok, partialDeepStrictEqual, strictEqual } from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import type { GatewayWorld } from "../support/GatewayWorld.ts";
import { callThroughProxy } from "../support/http/callThroughProxy.ts";
import {
  addScenarioOrganization,
  addScenarioPrincipal,
  grantScenarioPermission,
  setScenarioProductEnabled,
} from "../support/platform/addScenarioPrincipals.ts";
import { relationshipOf } from "../support/relationshipOf.ts";
import { requireRealOrganization } from "../support/requireRealOrganization.ts";
import { hasRelationship, writeRelationship } from "../support/spiceDbRelationships.ts";

/** How long the event steps wait, in milliseconds. */
const EVENT_TIMEOUT_MS = 10_000;

/** What a client of the product's API accepts, as the steps of `@fundusstack/testing-sdk` send it. */
const ACCEPT = { accept: "application/vnd.api+json, application/json" };

/** Fails for a product other than the gateway. */
function requireGateway(product: string): void {
  strictEqual(product, "mcp-gateway", `This suite tests the product mcp-gateway, not ${product}.`);
}

/** An event the platform received from the product, as far as the steps read it. */
type ReceivedEvent = { readonly type: string };

/**
 * The events the platform received: the ones the fake platform recorded, or
 * the ones the real platform delivered to the webhook receiver that every
 * tenant of the scenario subscribed (`createRealPlatform`).
 */
async function receivedEventsOf(world: GatewayWorld): Promise<readonly ReceivedEvent[]> {
  if (!world.isRealPlatform) return world.fakePlatform.receivedEvents();
  const { webhookReceiver } = world.environment.platform.stack;
  const perTenant = await Promise.all(
    [...world.realOrganizations.keys()].map((tenantId) => webhookReceiver.eventsOf(tenantId)),
  );
  return perTenant.flat();
}

/** Waits until the platform received an event that matches; the failure lists every event it received. */
async function waitForEvent(
  world: GatewayWorld,
  description: string,
  isMatch: (event: ReceivedEvent) => boolean,
): Promise<void> {
  let received: readonly ReceivedEvent[] = [];
  try {
    await waitUntil(
      async () => {
        received = await receivedEventsOf(world);
        return received.find(isMatch);
      },
      { timeoutMs: EVENT_TIMEOUT_MS, description },
    );
  } catch (error) {
    throw new Error(`The platform did not receive ${description}; received ${JSON.stringify(received)}`, {
      cause: error,
    });
  }
}

Given(
  "the product {string} is enabled for the organization {string}",
  async function (this: GatewayWorld, product: string, name: string) {
    requireGateway(product);
    await addScenarioOrganization(this, { name, isEnabled: true });
  },
);

Given(
  "the product {string} is enabled for the organization {string} at the address {string}",
  async function (this: GatewayWorld, product: string, name: string, address: string) {
    requireGateway(product);
    await addScenarioOrganization(this, { name, isEnabled: true, address });
  },
);

Given(
  "the product {string} is not enabled for the organization {string}",
  async function (this: GatewayWorld, product: string, name: string) {
    requireGateway(product);
    await addScenarioOrganization(this, { name, isEnabled: false });
  },
);

Given(
  "the product is not enabled any more for the organization {string}",
  async function (this: GatewayWorld, name: string) {
    await setScenarioProductEnabled(this, name, false);
  },
);

Given(
  "the product is enabled again for the organization {string}",
  async function (this: GatewayWorld, name: string) {
    await setScenarioProductEnabled(this, name, true);
  },
);

Given(
  "{string} is a user of {string}",
  async function (this: GatewayWorld, name: string, organization: string) {
    await addScenarioPrincipal(this, { name, organization, type: "user" });
  },
);

Given(
  "{string} is a service account of {string}",
  async function (this: GatewayWorld, name: string, organization: string) {
    await addScenarioPrincipal(this, { name, organization, type: "service_account" });
  },
);

Given(
  "{string} holds the permission {string}",
  async function (this: GatewayWorld, name: string, permission: string) {
    await grantScenarioPermission(this, name, permission);
  },
);

Given("the relationship {string} exists", async function (this: GatewayWorld, text: string) {
  await writeRelationship(this.spiceDb, relationshipOf(interpolate(text, this.values)));
});

When(
  "{string} calls {word} {string} on {string}",
  async function (this: GatewayWorld, name: string, method: string, path: string, product: string) {
    requireGateway(product);
    await callThroughProxy(this, { name, method, path, headers: ACCEPT });
  },
);

When(
  "{string} calls {word} {string} on {string} at the address of {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    organization: string,
  ) {
    requireGateway(product);
    const { host } = requireRealOrganization(this, organization);
    await callThroughProxy(this, { name, method, path, host, headers: ACCEPT });
  },
);

When(
  "{string} calls {word} {string} on {string} with:",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    body: string,
  ) {
    requireGateway(product);
    await callThroughProxy(this, { name, method, path, body, headers: ACCEPT });
  },
);

When(
  "{string} calls {word} {string} on {string} through the application {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    application: string,
  ) {
    requireGateway(product);
    await callThroughProxy(this, { name, method, path, application, headers: ACCEPT });
  },
);

Then(
  "the platform received the event {string}",
  { timeout: EVENT_TIMEOUT_MS + 5000 },
  async function (this: GatewayWorld, type: string) {
    await waitForEvent(this, `the event ${type}`, (event) => event.type === type);
  },
);

Then(
  "the platform received the event {string} with:",
  { timeout: EVENT_TIMEOUT_MS + 5000 },
  async function (this: GatewayWorld, type: string, expected: string) {
    const shape: unknown = JSON.parse(interpolate(expected, this.values));
    await waitForEvent(
      this,
      `the event ${type} with ${JSON.stringify(shape)}`,
      (event) => event.type === type && containsShape(event, shape),
    );
  },
);

Then("the platform received no event {string}", async function (this: GatewayWorld, type: string) {
  // The real platform delivers through its outbox and webhook queue, each polled every 100 ms.
  await setTimeout(this.isRealPlatform ? 2000 : 500);
  const received = (await receivedEventsOf(this)).filter((event) => event.type === type);
  strictEqual(received.length, 0, `The platform received ${type}: ${JSON.stringify(received)}`);
});

Then("SpiceDB has the relationship {string}", async function (this: GatewayWorld, text: string) {
  ok(
    await hasRelationship(this.spiceDb, relationshipOf(interpolate(text, this.values))),
    `SpiceDB has no ${text}.`,
  );
});

Then("SpiceDB has no relationship {string}", async function (this: GatewayWorld, text: string) {
  ok(
    !(await hasRelationship(this.spiceDb, relationshipOf(interpolate(text, this.values)))),
    `SpiceDB has ${text}.`,
  );
});

/** Whether a value contains a shape: every member it names, with the same value. */
function containsShape(value: unknown, shape: unknown): boolean {
  try {
    partialDeepStrictEqual(value, shape);
    return true;
  } catch {
    return false;
  }
}
