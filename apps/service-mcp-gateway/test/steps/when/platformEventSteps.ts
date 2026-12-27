import { When } from "@cucumber/cucumber";
import { interpolate } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { deletionOf, platformDeletionOf } from "../../support/deletionOf.ts";
import { postPlatformDelivery } from "../../support/http/postPlatformDelivery.ts";
import { platformEventOf } from "../../support/platformEventOf.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";

/** The value under which the last delivered event is remembered, for delivering it again. */
const LAST_EVENT = "lastPlatformEvent";

/** Delivers an event signed with the test secret and remembers it. */
async function deliver(world: GatewayWorld, event: Record<string, unknown>): Promise<void> {
  const body = JSON.stringify(event);
  world.values.set(LAST_EVENT, body);
  await postPlatformDelivery(world, { body, webhookId: String(event["id"]) });
}

When(
  "the platform delivers {string} for {string}",
  async function (this: GatewayWorld, type: string, name: string) {
    const principal = requirePrincipal(this, name);
    await deliver(
      this,
      platformEventOf({ type, tenantId: principal.tenantId, data: { userId: principal.id } }),
    );
  },
);

When(
  /^the platform delivers "([^"]*)" of "([^"]*)"(?: that occurred (\d+) minutes ago)? with the data:$/,
  async function (
    this: GatewayWorld,
    type: string,
    organization: string,
    minutesAgo: string | undefined,
    data: string,
  ) {
    const { tenantId } = requireOrganization(this, organization);
    const event = platformEventOf({
      type,
      tenantId,
      data: JSON.parse(interpolate(data, this.values)) as Record<string, unknown>,
    });
    const occurredAt = new Date(Date.now() - Number(minutesAgo ?? 0) * 60_000).toISOString();
    await deliver(this, { ...event, occurredAt });
  },
);

When(
  /^the platform starts the deletion of (the tenant|the gateway's data) of "([^"]*)" and delivers it$/,
  async function (this: GatewayWorld, what: string, organization: string) {
    const event = await this.fakePlatform.startDeletion(deletionOf(this, what, organization));
    await deliver(this, { ...event });
  },
);

When(
  /^the operator starts the final deletion of (the tenant|the gateway's data) of "([^"]*)"$/,
  { timeout: 20_000 },
  async function (this: GatewayWorld, what: string, organization: string) {
    if (!this.isRealPlatform) throw new Error("Only the real platform has an operator (@platform).");
    const { tenantId } = requireOrganization(this, organization);
    await this.environment.platform.client.startDeletion(tenantId, platformDeletionOf(what));
  },
);

When(
  "the platform delivers a deletion of the gateway's data of {string} that no longer runs",
  async function (this: GatewayWorld, organization: string) {
    // Started and given up again before the delivery arrives: the organisation enabled the gateway again.
    const deletion = deletionOf(this, "the gateway's data", organization);
    const event = await this.fakePlatform.startDeletion(deletion);
    this.fakePlatform.finishDeletion(deletion);
    await this.fakePlatform.setProductEnabled(deletion.tenantId, true);
    await deliver(this, { ...event });
  },
);

When(
  /^the platform finishes the deletion of (the tenant|the gateway's data) of "([^"]*)"$/,
  function (this: GatewayWorld, what: string, organization: string) {
    this.fakePlatform.finishDeletion(deletionOf(this, what, organization));
  },
);

When("the platform delivers the last event again", async function (this: GatewayWorld) {
  const body = this.values.get(LAST_EVENT);
  if (body === undefined) throw new Error("No platform event was delivered in this scenario.");
  await postPlatformDelivery(this, { body, webhookId: String((JSON.parse(body) as { id: string }).id) });
});

When(
  /^a delivery of "([^"]*)" for "([^"]*)" (without a signature|under another webhook-id|as plain text|larger than 64 KiB|with a body that is not JSON) is posted to the gateway$/,
  async function (this: GatewayWorld, type: string, name: string, how: string) {
    const principal = requirePrincipal(this, name);
    const event = platformEventOf({ type, tenantId: principal.tenantId, data: { userId: principal.id } });
    const body = JSON.stringify(event);
    const webhookId = String(event["id"]);
    switch (how) {
      case "without a signature":
        await postPlatformDelivery(this, { body, webhookId, secret: null });
        return;
      case "under another webhook-id":
        await postPlatformDelivery(this, { body, webhookId: "evt_another" });
        return;
      case "as plain text":
        await postPlatformDelivery(this, { body, webhookId, contentType: "text/plain" });
        return;
      case "with a body that is not JSON":
        await postPlatformDelivery(this, { body: `${body.slice(0, -1)},`, webhookId });
        return;
      case "larger than 64 KiB":
        await postPlatformDelivery(this, {
          body: JSON.stringify({ ...event, padding: "x".repeat(70_000) }),
          webhookId,
        });
        return;
      default:
        throw new Error(`Unknown delivery "${how}".`);
    }
  },
);
