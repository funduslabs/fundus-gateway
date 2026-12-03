import { When } from "@cucumber/cucumber";
import { interpolate } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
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

/** `data` of a `license.*` event of the organisation's license, as the fake platform reports it now. */
function licenseDataOf(world: GatewayWorld, organization: string): Record<string, unknown> {
  const { tenantId } = requireOrganization(world, organization);
  const license = world.fakePlatform.licenseOf(tenantId);
  if (license === undefined) throw new Error(`"${organization}" holds no license.`);
  return {
    licenseId: license.id,
    productId: world.fakePlatform.productSlug,
    plan: "standard",
    ...(license.dataRetainedUntil === null ? {} : { dataRetainedUntil: license.dataRetainedUntil }),
  };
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
  "the platform delivers {string} for the license of {string}",
  async function (this: GatewayWorld, type: string, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    await deliver(this, platformEventOf({ type, tenantId, data: licenseDataOf(this, organization) }));
  },
);

When(
  "the platform delivers {string} for the license of {string} with the data:",
  async function (this: GatewayWorld, type: string, organization: string, data: string) {
    const { tenantId } = requireOrganization(this, organization);
    const overrides = JSON.parse(interpolate(data, this.values)) as Record<string, unknown>;
    await deliver(
      this,
      platformEventOf({ type, tenantId, data: { ...licenseDataOf(this, organization), ...overrides } }),
    );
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

When(
  "I remember the data retention of the license of {string} as {string}",
  function (this: GatewayWorld, organization: string, key: string) {
    const until = this.fakePlatform.licenseOf(
      requireOrganization(this, organization).tenantId,
    )?.dataRetainedUntil;
    if (until === undefined || until === null)
      throw new Error(`The license of "${organization}" keeps no data.`);
    this.values.set(key, until);
  },
);
